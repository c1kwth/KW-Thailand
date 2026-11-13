# Office Workspace — System Architecture
**Version:** 1.0 draft | **Status:** Proposed architecture; hosting capability not verified

## Confirmed platform constraints
Company-owned existing hosting, dedicated MySQL, internal staff audience, hybrid Google SSO + local password. No coupling to other projects.

## Proposed stack
Next.js App Router + React + TypeScript; Tailwind CSS v4 + shadcn/ui; Zod; Prisma with MySQL; secure identity/session solution supporting OIDC and password credentials; server-side RBAC; Vitest + Playwright. Select and lock package versions against actual deployment runtime before implementation.

## Architecture style: Modular Monolith
One deployable app, shared infrastructure, clear domain boundaries. Module code should interact through defined services/public interfaces rather than deep-import internal repositories.

```mermaid
flowchart TD
  USER[Internal staff browser] --> WEB[Next.js UI + Server]
  WEB --> AUTH[Identity / Sessions / RBAC]
  WEB --> MOD[Business module boundary]
  MOD --> A[KW Agent planned]
  MOD --> H[HR planned]
  MOD --> I[IT Access planned]
  AUTH --> ORM[Prisma data access]
  A --> ORM
  H --> ORM
  I --> ORM
  ORM --> DB[(Dedicated MySQL)]
  AUTH --> GOOGLE[Google OIDC]
```

## Proposed folder boundaries
```text
src/app/(auth)/                 login and recovery routes
src/app/(workspace)/            dashboard, profile, module placeholders
src/app/api/                    API route handlers
src/modules/identity/           accounts, roles, permissions, sessions, audit
src/modules/agents/             future agent domain
src/modules/hr/                 future employee domain
src/modules/it-access/          future assets and access domain
src/components/ui/             shared UI components
src/components/layout/          sidebar/header/shell
src/lib/                        common infrastructure and utilities
prisma/                         schema and migration history
```

## Identity boundary
A User is an internal access principal. AuthAccount/PasswordCredential store sign-in identities separately. Future Employee and Agent records are separate domain entities, not automatically auth accounts. Only explicit verified linking is allowed. Keep privileged operations on server and audit them.

## Authentication implementation (selected 2026-11-11)
- NextAuth.js v5 (`next-auth` 5.0.0-beta.32) handles Google OAuth and email/password sign-in; Prisma 6.19.0 connects to the dedicated MySQL database.
- JWT cookies are limited to eight hours. Protected server routes re-check that the canonical account is still `ACTIVE` in MySQL; do not authorize using UI visibility or stale role claims.
- Public registration and automatic user creation are disabled. Login accepts only pre-provisioned `ACTIVE` users. Roles remain exactly `SUPER_ADMIN` and `USER`, with `USER` as the database default.
- Passwords use bcrypt hashes. Credential failures are throttled per normalized email (stored as an HMAC): five failures within 15 minutes trigger a 15-minute lockout. Source-IP throttling awaits verified reverse-proxy behavior.
- Google sign-in requires a verified Google email and an explicitly pre-linked `auth_accounts` identity belonging to the active user. Matching email alone never creates or links an account; the account-linking/provisioning workflow remains to be implemented.
- Auth.js identity tables use `identity_users` and `auth_*` names to avoid changing the legacy bootstrap `users` table in `db/init.sql`.
- Secrets are runtime environment variables. Google is unavailable until OAuth credentials are configured; no secrets belong in the repository.

## Data boundaries
One dedicated MySQL database is acceptable for MVP; module tables are logically isolated by schema/model ownership. Use migrations and explicit constraints. No distributed worker, external storage or queue required until a concrete module workflow demands it.

## Environment/deployment
Development data and secrets separate from production; staging recommended. Existing host needs verified compatible Node runtime, HTTPS/TLS, process supervision, MySQL connectivity, backup ownership and safe deployment/rollback. Do not assume Plesk specifics until inspected.

## Operational standards
Structured redacted errors, request correlation, secrets outside repository, least-privilege DB credentials, migration review, role tests, backup+restore rehearsal, monitoring. Avoid logging credentials, tokens and sensitive HR information.

## Architecture decision record (proposed)
- ADR-001 Modular monolith vs microservices: prefer simple single deployable for MVP.
- ADR-002 MySQL + Prisma: chosen DB, proposed ORM; verify runtime/adapter versions.
- ADR-003 Hybrid auth: separate provider identities, canonical User, secure verified linking.
- ADR-004 Theme: fixed Dark across the app per explicit user decision on 2026-11-12, applied by the server root layout. Retain existing Light tokens for possible future use; no OS-default selection or switcher in the current UI. Grain remains decorative only.

## Open decisions
Initial-account provisioning and explicit Google account-linking workflow, MFA/verification, password reset, permission granularity, server capabilities, database backup/restoration, audit-retention duration.

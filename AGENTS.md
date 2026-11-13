1. Project identity and intent
Office Workspace is an independent internal company web application intended to consolidate scattered internal workflows and data into one usable workspace. It has three planned business modules:
- KW Agent: Agent information management.
- HR: Employee information management.
- IT Access: IT asset and system access management.
The first MVP is Workspace Core only: authentication, sessions, dashboard shell, navigation, profile, user administration, roles/permissions, module access gates, and essential audit events. The business features of the three modules are out of scope for the first MVP unless specifically approved.

Only company staff are intended to sign in to the initial release. A person represented by a KW Agent record is not automatically a Workspace login user.

Do not import business assumptions, database schemas, terminology, or workflows from unrelated projects. This project has its own requirements and source of truth.
2. Confirmed decisions vs proposals
Confirmed product decisions
- Authentication experience: hybrid — Google Sign-In and email/password.
- Hosting: existing company server (exact runtime and deployment method are not yet verified).
- Database engine: MySQL, dedicated to Office Workspace.
- Audience: company staff only in the initial release.
- Visual direction: Black Hole Monochrome Enterprise, Soft Modern, balanced density, desktop-first responsive.
- Current theme decision (2026-11-12): fixed dark mode across the app, per explicit user request. Retain existing light tokens for possible future use; no theme switcher or OS-default selection is required for the current UI.
- Fonts: IBM Plex Sans Thai for Thai, Inter for English.
- Main navigation: left sidebar plus header.
- Atmospheric film grain/noise and black-hole visuals belong in decorative surfaces only; preserve legibility on forms, data tables, and accessible controls.
Proposed implementation direction (verify before coding)
- Next.js App Router + TypeScript.
- Tailwind CSS v4 + shadcn/ui + lucide-react.
- Prisma for MySQL, Zod for validation.
- Modular Monolith with explicit domain boundaries.
- Server-side RBAC for authorization.
Do not assume these libraries, versions, provider packages, commands, or paths are already installed. Inspect package.json, the lockfile, and actual source tree first. Do not treat a planning document as evidence of implemented functionality.
3. Source-of-truth order
Read only the relevant documents for the task, using this precedence when they conflict:
1. The user's latest explicit requirement and accepted decisions.
2. Current repository code, configuration, migrations, and tests for what is actually implemented.
3. docs/01-product/PROJECT_SCOPE.md and docs/01-product/PRODUCT_VISION.md for product scope.
4. docs/01-product/SITEMAP.md and docs/02-design/USER_FLOWS.md for routes and journeys.
5. docs/02-design/DESIGN_SYSTEM.md and docs/02-design/UI_UX_GUIDELINES.md for visual and interaction conventions.
6. docs/03-architecture/SYSTEM_ARCHITECTURE.md, DATABASE_ERD.md, and RBAC_MATRIX.md for design decisions.
7. docs/04-development/API_CONVENTIONS.md for endpoint contracts.
8. docs/05-operations/ for retention, security, and deployment checks.
Some documents may not exist yet. If a necessary document is missing, report the gap; do not fabricate that it has been approved. If documentation conflicts with implemented code, explain the discrepancy and propose a targeted resolution rather than silently rewriting either one.
4. Development operating rules
1. Understand before editing: inspect relevant files, dependencies, routes, and tests.
2. Plan first for nontrivial tasks: state the objective, files likely to change, risks, and acceptance criteria.
3. Keep changes scoped: no unrelated refactors, redesigns, dependency upgrades, or module additions.
4. Never modify protected production data or schema casually. Review migration effects, recovery options, and environment targeting.
5. Small, reviewable changes: prefer vertical slices with a specific user-visible result and focused tests.
6. No fabricated completion: clearly distinguish planned, implemented, tested, deployed, and verified states.
7. Document decisions: update the relevant spec when the agreed API, schema, permissions, or UI behavior changes.
8. Ask before irreversible or high-impact operations: deletion, production deploy, destructive migrations, user access changes, or real notification/email sends.
9. Preserve existing user work and do not overwrite unrelated changes.
10. Security and correctness take priority over visual polish or speed.
5. Architecture and folder boundaries
Recommended structure, subject to confirmation against the actual repository:
src/
  app/                  # App Router pages, layouts, route handlers
  components/
    ui/                 # Shared UI primitives
    layout/             # Sidebar, header, workspace shell
  modules/
    identity/           # Account/session/user/roles/permissions
    agents/             # KW Agent domain (future business MVP)
    hr/                 # HR domain (future business MVP)
    it-access/          # IT domain (future business MVP)
  lib/                  # Cross-cutting utilities and infrastructure
  types/
prisma/
public/
  textures/
  illustrations/
docs/
tests/
Keep route entrypoints thin. Business rules belong in domain services; data access belongs in repositories or well-defined data access functions; validation belongs in shared schemas at trust boundaries. Avoid direct imports of a different module's private implementation; expose deliberate interfaces if cross-module interaction becomes necessary.

Use a single application deployment initially, not independent microservices. A single MySQL database may contain tables owned by different domains; ownership and access rules remain explicit.
6. Authentication and authorization
- Support Google Sign-In and email/password in the product design.
- Choose and document the actual authentication library and provider configuration before implementing auth. Do not invent auth endpoints or assume a specific session strategy.
- No public self-registration unless separately approved. Initial access is for approved company staff.
- Verify account eligibility against an approved company user lifecycle; email/domain matching alone must not automatically grant access.
- Do not automatically link Google and password accounts solely because their email addresses match; require an explicit, secure account-linking policy.
- Store passwords only as strong password hashes using an appropriate maintained implementation; never store or log plaintext passwords or credential tokens.
- Use secure cookie/session settings; apply CSRF protections where relevant, login throttling, and consistent generic errors for account discovery-sensitive flows.
- Authentication answers who a user is; authorization answers what actions they can perform.
- Enforce authorization on the server for every protected operation. Hidden buttons and sidebar entries are only UI convenience, not access control.
- Default to deny. Design permissions as named capabilities, for example users:read, users:create, users:update, roles:manage, audit:read, and later agents:read, hr:read, it-access:manage.
- The account roles are exactly SUPER_ADMIN and USER; module grants are separate. The detailed Role–Permission and Module Access matrix remains subject to review. Do not assume any role may read all sensitive HR records.
- Log high-impact administrative events with actor, action, target, timestamp, and result, while excluding secrets and unnecessary sensitive personal data.
7. Data, validation, and API conventions
- Use MySQL as the primary database for this application.
- Design schema and indexes around actual approved requirements. Use migrations in version control and review generated SQL before production application.
- Protect data integrity with constraints, uniqueness rules, transactions where needed, and explicit deletion/retention rules.
- Validate untrusted input at server boundaries using Zod (if installed/approved). TypeScript types alone do not validate runtime input.
- Return predictable JSON with structured error codes, suitable HTTP status codes, and field-level validation errors.
- Never expose stack traces, connection strings, tokens, or internal details in client errors.
- Paginate list endpoints and constrain search/filter parameters. Avoid building generic endpoints before real use cases exist.
- Use consistent UTC timestamps in storage and localize display appropriately.
- Treat imports from spreadsheets or external systems as future scoped integrations; no sync logic in Workspace Core without approved requirements.
8. UI and Design System rules
The approved visual direction is Black Hole Monochrome Enterprise, not a bright multicolor dashboard.
- Use shared semantic CSS tokens, not scattered hardcoded colors.
- Use the current approved fixed dark mode from the root layout. Do not add OS-default selection or a theme switcher without a new requirement; retain existing semantic tokens rather than hardcoding dark colors in components.
- Use IBM Plex Sans Thai for Thai and Inter for English, with reasonable system fallbacks.
- Use the shared component layer (shadcn/ui if installed), Lucide icons, consistent states, and predictable keyboard behavior.
- Desktop navigation: persistent/collapsible sidebar with top header. Mobile: drawer or otherwise appropriately accessible navigation.
- Balanced density: readable tables with search, sorting, filtering, pagination where needed; maintain clear hierarchy and adequate target sizes.
- Noise, film grain, accretion-ring imagery, glows, and vignettes are decorative. Use them on login, hero, or selected empty states, not under table cells or dense forms.
- Provide clear loading, empty, error, disabled, hover, focus, and success states.
- Honor reduced-motion preferences, readable text contrast, and visible keyboard focus. Never communicate status by color alone.
- No arbitrary per-module palette changes. KW Agent, HR, and IT Access share one design language.
Design reference: docs/02-design/DESIGN_SYSTEM.md. If the implementation stylesheet differs, flag it rather than creating competing token systems.
9. Testing and verification
Match verification effort to changed behavior. On tasks affecting access control or sensitive data, do not skip security tests merely to save time.
- Static checks: TypeScript and lint.
- Unit tests: validation, permission helpers, pure business rules.
- Integration tests: auth callbacks/account linking, database writes, API validation, authorization boundaries.
- E2E smoke tests: sign in, sign out, access denied, sidebar navigation, user administration and role changes (when implemented).
- Check fixed dark rendering under both light and dark OS preferences, and major responsive breakpoints for UI changes.
- Test that unauthorized requests cannot read or mutate protected resources even with a manually crafted API request.
- Run production build and deployment checks before release. Commands depend on actual package.json; never claim tests passed without tool evidence.
Provide a handoff summary for implementation work:
Changed:
Reason:
Files:
Checks run + results:
Known risks / unverified items:
Next action:
10. Operations and privacy
- Hosting is on the existing company server, but runtime, reverse proxy, SSL, deployment path, backup tooling, and CI/CD are not yet verified.
- Separate development and production environments. Never commit .env, private keys, session secrets, or real user records.
- Keep logs structured and sanitized; avoid logging employee personal data unless operationally necessary and explicitly approved.
- Define retention periods and deletion privileges before processing real HR and IT-access data. Do not copy another system's retention durations.
- Before production release, confirm backup and restore procedures, HTTPS, monitoring, migration plan, rollback, secrets management, and role-based E2E coverage.
- Never mark a production-readiness checklist item as complete without evidence from this repository and environment.
11. Current MVP boundary and deferred work
Workspace Core MVP:
- Hybrid sign-in/sign-out and secure session handling.
- Dashboard/workspace shell with sidebar and header.
- Profile and user administration.
- Roles, permissions, and module access control.
- Essential administrative audit records.
- Responsive, accessible, theme-aware interface.
Deferred unless separately approved:
- KW Agent records, import and management workflows.
- HR employee records and employee lifecycle workflows.
- IT asset inventory and entitlement management.
- Advanced reporting, real-time notifications, offline/PWA, native apps, background sync, file storage and external integrations.
A placeholder menu/route for a future module is not evidence that the module is implemented.
12. Open decisions before implementation
The following remain unresolved and must not be guessed silently:
1. Approved company email domain(s), employee invitation/provisioning and account lifecycle.
2. Authentication library, Google OAuth settings, password reset and account linking policy.
3. Exact module access grants, HR privacy boundary, and access approval workflow (account roles are fixed: SUPER_ADMIN and USER).
4. Server runtime, Node.js compatibility, MySQL version, reverse proxy and deployment model.
5. Actual package/library versions, installed components and CSS configuration.
6. First release acceptance criteria and measurable performance target/environment.
7. Audit log retention, HR data retention and security incident ownership.
The agent may propose defaults with trade-offs, but should not present a proposal as a confirmed decision.
13. Working principle
Design the smallest correct foundation, then build one verified vertical slice at a time. Favor explicit module boundaries, server-enforced permissions, reusable UI, documented decisions, and evidence-backed completion over speculative complexity.
Confirmed role policy (2026-11-11)
- Exactly two roles: SUPER_ADMIN and USER. Each account has one role, default USER.
- HR, IT and KW Agent are modules or job responsibilities, never separate roles.
- Only SUPER_ADMIN may administer users, roles and module grants; server-side checks are mandatory.
- Consult docs/03-architecture/RBAC_MATRIX.md before modifying access logic.
- Do not introduce additional roles without explicit user approval.
14. Change Impact Analysis (Rule 2)
Before nontrivial edits, inspect current references, call sites, tests and related contracts for the area being changed.
- Identify affected routes, shared components, domain services, data models, API consumers, and permissions.
- Distinguish a local change from a cross-module change; list any backward-compatibility concerns.
- For globals.css, design tokens, ThemeProvider and shared UI primitives, assess effects across KW Agent, HR, IT Access and workspace core.
- For auth or RBAC changes, review both UI visibility and server-side guards on every relevant entry point.
- State likely impact and safe verification steps before applying broad changes. Do not refactor unrelated code opportunistically.
15. MySQL / Prisma Migration Safety (Rule 3)
- Keep schema changes in version-controlled Prisma migrations; inspect SQL and data implications, especially nullability, uniqueness, foreign keys and column renames.
- Never run prisma db push, prisma migrate reset, DROP/TRUNCATE, destructive seed commands or manual production DDL against production without explicit authorization and a reviewed recovery plan.
- Use the workflow supported by the installed Prisma version; prisma migrate dev is for development and prisma migrate deploy is for reviewed deployment migrations.
- For risky migrations, prepare backup and test restore, plan phased/backward-compatible migrations where feasible, and identify rollback or forward-fix steps.
- Verify the target environment and database URL without logging credentials before database commands.
- Do not change or delete real records as part of test setup; use isolated test data and databases.
16. Security by Default (Rule 4)
- All protected server actions, route handlers and data queries must validate the authenticated user, active account status, and the relevant module permission or administrative capability.
- Enforce the two-role model (SUPER_ADMIN, USER); module access is not another role. No implicit permissions from page visibility or email domain.
- Deny access by default, apply least privilege, and validate resource ownership/scope where appropriate to prevent IDOR.
- Validate and normalize untrusted input, encode output safely, and use parameterized ORM queries (no string-concatenated SQL).
- Handle hybrid sign-in and account linking using a documented secure policy; never automatically merge accounts based solely on matching email.
- Keep secrets in approved environment/configuration management, not repository, logs, client bundles or error responses.
- Add rate limits and abuse safeguards at authentication and sensitive mutation endpoints as appropriate; review CSRF/session cookie controls of the chosen auth implementation.
- Treat HR personal data, device assignments and access records as sensitive; collect and expose only what is needed.
17. Error Handling and Observability (Rule 5)
- Use consistent errors with a stable machine-readable code, safe user-facing message, and appropriate HTTP status; field errors should be structured.
- Never expose raw database errors, stack traces, SQL, secrets, tokens or private employee information to clients.
- Log server errors in a structured, sanitized format with timestamp, operation/route, severity and correlation/request ID where available.
- Audit security-sensitive business actions separately from diagnostic logs: who performed what, on which entity, when, and the result; do not record secrets or raw credentials.
- Do not silently swallow exceptions; preserve causes for secure server-side diagnosis. Log once at an appropriate boundary to avoid noisy duplicates.
- Do not claim monitoring, alerts or audit persistence exists until implementation and verification are demonstrated.
18. Testing Strategy (Rule 6)
- Add focused unit tests for permission helpers, Zod validation schemas and domain rules.
- Add integration tests for authenticated mutations, role/module access enforcement, session/account linking and Prisma persistence where applicable.
- Add negative tests: unauthenticated, disabled user, missing module grant, privilege escalation, invalid inputs and cross-record access.
- Add Playwright E2E coverage for critical journeys when implemented: sign-in/sign-out, denied routes, super-admin user management and theme-responsive navigation.
- For shared UI changes, verify light/dark modes, system default behavior, keyboard focus, reduced motion and desktop/mobile breakpoints.
- Run relevant TypeScript, lint and targeted tests for the change; run broader suites/build at release boundaries or when impact justifies them.
- Report exact commands and outcomes. If tests are not run, mark them Not run and explain why; never fabricate green results.
19. Module Boundary Rules (Rule 7)
- identity owns sign-in identity, sessions, user lifecycle, roles and module access grants.
- agents, hr and it-access own only their own future domain models, rules, repositories and UI feature components.
- Share generic components through src/components/ui and layout through src/components/layout; keep feature-specific components within their modules.
- Use deliberate public module interfaces/services; do not import private repositories or internal files directly across domains.
- Keep route handlers/pages thin. Apply permission checks at server boundaries and within sensitive domain operations where necessary.
- Avoid circular imports and hidden shared mutable state. Do not introduce a microservice, job queue or generic abstraction without a demonstrated use case.
- Any cross-module workflow must document owner, data exchange and authority to access the data.
20. Dependency Management (Rule 8)
- Before installing a package, inspect package.json, lockfile and existing utilities for equivalent functionality; prefer built-in or already approved dependencies.
- Check Next.js, React, Prisma, Tailwind v4 and shadcn/ui compatibility with the actual installed versions; do not guess from examples.
- Favor maintained, narrowly scoped libraries with acceptable license and security posture. Document rationale for significant new dependencies.
- Use the repository's existing package manager and lockfile; do not mix npm/pnpm/yarn lockfiles.
- Avoid unrelated dependency upgrades; review changelogs and migration notes for major upgrades and run regression checks.
- Never add dependencies that send internal data to external services without an explicit product/security decision.
21. Shared UI and Theme Implementation Guardrails
These rules reinforce, rather than replace, docs/02-design/DESIGN_SYSTEM.md:
- Search existing shared components before adding a new Button, Input, Dialog, Table, Card, Select, Form or notification primitive. Prefer variants/composition over duplication.
- Use shadcn/ui components from `src/components/ui` for UI primitives, including Select, Checkbox, InputGroup, Card, Avatar and Badge. Do not recreate these controls with styled native elements when a shared component is available. Plain HTML remains appropriate for semantic layout, forms and necessary hidden inputs.
- If a required component is missing, add only that component and its required registry files from the official shadcn registry. Inspect the installed CLI's dry run first. Reuse installed dependencies and preserve existing shared components; do not install every component, overwrite customized files or upgrade unrelated packages.
- Follow `components.json` and the actual installed component APIs. The current style is `base-nova` with Base UI. Do not mix in incompatible Radix examples, another shadcn style, CDN Tailwind, external icon fonts or a second design system.
- Preserve behavior when adopting shared components. Keep accessible labels, keyboard interaction, focus states and form submission working. A named shadcn Select already supplies its form input; do not add duplicate named hidden fields. Verify the rendered desktop/mobile layout and actual interactions rather than assuming component reuse guarantees correctness.
- Before styling a route or component, inspect and reuse the semantic tokens in `src/app/globals.css`. Add a shared token there only when no existing token fits. Use Tailwind utilities for local layout, and a colocated CSS Module only when utilities are insufficient. Do not duplicate global rules, hardcode brand colors, or create a second theme-token system.
- Preserve the Black Hole visual direction: decorative noise/grain/halo only in specified hero/login/empty-state surfaces; keep data tables and forms clear.
- Verify fixed dark rendering under both OS color-scheme preferences when editing tokens, layouts or shared primitives. Revisit this check only if selectable themes are approved later.
- If referenced assets or ThemeProvider are not yet implemented, record the gap rather than assuming they are functional.
22. Development Diary
For meaningful implementation work, maintain docs/diary/YYYY-MM-DD.md with concise entries:
- Goal and completed changes; files touched.
- Decisions and impact analysis.
- Commands/tests executed, results, and any checks not run.
- Bugs, risks, unresolved questions, and next action.
Record only work actually performed. Keep sensitive values and personal data out of diary entries. Do not create fake diary entries for planning-only conversations outside the repository.

23. Learning-Oriented Explanations and Comment Lifecycle
- After meaningful code changes, explain in beginner-friendly Thai the goal, changed files, input/output data, execution flow, server/client boundaries, relevant SE trade-offs, checks and remaining limitations. Keep actual symbol names and distinguish implemented behavior from proposals.
- Add concise teaching comments only where they help explain an unfamiliar concept or non-obvious flow in the current task. Prefix temporary teaching comments with `LEARN:` using the language's valid comment syntax. Do not annotate every line or retrofit teaching comments across unrelated files.
- For a teaching walkthrough, document each relevant file, exported function and logic-bearing helper with its actual caller/source file, execution environment, input shape and origin, processing/called functions, output recipient, and error/side-effect path. Name concrete symbols/paths; do not stop at abstract terms such as "service" or "handles data". Cover inline event handlers when they move data. Use a linked flow map for cross-file chains and clearly distinguish a TypeScript type, a function reference, JSX, an HTTP response, a redirect and a persisted value. Never include real credentials or personal data in examples.
- Keep durable maintenance comments separate from `LEARN:` comments. Durable comments explain non-obvious reasons, security boundaries, business invariants, framework constraints or public contracts rather than restating readable code. Update them when behavior changes. Never include secrets or unnecessary personal data.
- A user's "OK" or statement that they understand does not authorize comment cleanup or a commit. Wait for an explicit cleanup request; commit only when explicitly requested.
- Before cleanup, identify the exact task/files and show the proposed `LEARN:` removals for confirmation. If scope is unclear, ask. Do not interpret a broad request to remove comments as permission for a repository-wide sweep or deletion of unrelated/user-authored comments.
- After confirmation, remove only the scoped temporary teaching comments. Preserve executable code, security/business/framework rationale, public API documentation, legal/license notices and tool directives such as `@ts-expect-error`, `eslint-disable` and formatter instructions. Never put a `LEARN:` annotation on a line containing executable code or a tool directive that might be accidentally deleted with it.
- Review the cleanup diff to ensure behavior is unchanged, run checks appropriate to the affected files, and report exact outcomes or checks not run. Move a useful teaching explanation to a scoped learning document when appropriate; do not delete durable rationale because the current reviewer already understands it.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

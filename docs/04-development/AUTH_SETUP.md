# Authentication setup

## Implemented scope

- NextAuth.js v5 (`5.0.0-beta.32`) with Google OAuth and Credentials providers.
- Prisma 6.19.0 against the dedicated MySQL database.
- Only pre-provisioned `ACTIVE` accounts can sign in. Public registration and automatic user creation are disabled.
- Credentials use bcrypt password hashes. Five failed attempts for a normalized email within 15 minutes trigger a 15-minute lockout; the throttle key is HMACed with `AUTH_SECRET` rather than storing the attempted email.
- Sessions use an eight-hour JWT cookie. Server-rendered protected routes re-check the account's current status in MySQL.
- Google sign-in requires a verified Google email **and** an `auth_accounts` record explicitly linked to the canonical user. Matching email alone does not link accounts.

The login UI is at `/login`; the authenticated shell is at `/dashboard`. `db/init.sql` contains a legacy `users` table and is intentionally unchanged. Auth.js uses separate `identity_users` and `auth_*` tables.

An `ACTIVE` `SUPER_ADMIN` can read, search and paginate the user directory at `/dashboard/users` or `GET /api/users`. Each entry point checks the canonical account on the server. This does not implement account creation, editing, deletion, role changes or module grants. See `docs/03-architecture/RBAC_MATRIX.md` and the user-directory contract in `API_CONVENTIONS.md`.

The Login remember-account option is a browser-only, explicit opt-in to remember an email, not a longer-lived authentication session. No password or auth token is stored by this preference. The saved email remains until the user unchecks the option or clears site data. The eight-hour JWT session policy is unchanged. Password visibility is a local UI toggle and starts masked on each page visit.

## Environment

Copy `.env.example` to `.env`, preserve the existing MySQL values, and replace every placeholder. Do not commit `.env`.

- `DATABASE_URL`: local MySQL connection string. Docker Compose provides the container URL internally.
- `AUTH_SECRET`: generate a unique secret, for example with `openssl rand -base64 32`.
- `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`: optional until Google OAuth is configured. Register `/api/auth/callback/google` as the authorized redirect URI. The Google button stays disabled when these are missing.
- Behind a reverse proxy, configure the proxy to overwrite/validate the host headers before enabling Auth.js host trust. The production proxy has not yet been verified.

## Database workflow

1. Review `prisma/migrations/20261111120000_identity_auth/migration.sql` and verify the target database.
2. For an isolated development database, run `npm run db:migrate:dev`.
3. For a reviewed deployment migration, run `npm run db:migrate:deploy` only after confirming environment targeting, backup, and recovery steps.

Neither command was run as part of this implementation. `npm run dev` and `npm run build` generate the Prisma Client before starting/building.

## Account provisioning and linking are still required

There is no registration or account-administration flow in this slice, and no default SUPER_ADMIN is created. An operator must use an approved, controlled provisioning process to create a user with a bcrypt password hash, the approved role, and `status = ACTIVE`. Do not insert real employee accounts until the lifecycle and authorization process is approved.

Google OAuth accounts must also be explicitly linked to that user in `auth_accounts` after verifying ownership of the provider identity. No email-only auto-link is allowed. A supported admin linking/provisioning workflow is a follow-up requirement; Google sign-in will deny users whose provider account is not already linked.

## Known limits

- NextAuth v5 is still a beta release; review upgrade notes before changing versions.
- `docs/03-architecture/RBAC_MATRIX.md` records the confirmed two-role model and the restricted user-directory policy. Module grants and user-administration mutation workflows remain deferred.
- Password reset, MFA, account linking UI, IP-based throttling, audit persistence, and production OAuth configuration are not implemented or verified.

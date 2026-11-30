# Workspace Core access policy

## Current IT authorization decision (2026-11-18)

The latest approved policy keeps exactly two account roles, `SUPER_ADMIN` and `USER`. The earlier three-role proposal below is historical and does not authorize an `ADMIN` rollout.

IT assets now have identity-owned, per-user `IT_ACCESS` grants. `READ` permits inventory, catalog, repair/history and private-photo reads. `MANAGE` includes these reads plus asset/catalog/custodian mutations, custody, repairs, retirement, photo upload and CSV export. An active `SUPER_ADMIN` has IT management access and alone may grant or revoke IT rights for `USER` accounts. No grant means deny. Pending/disabled/missing actors remain denied regardless of grants. Account roles and HR permissions are unchanged.

Server services re-read canonical account/grant records. Command transactions lock the actor account, and grant changes lock the target account too, ordering mutations against revocation. Photos recheck rights before finalization. Already-authorized in-flight reads cannot be recalled. No API exists for deleting audit events or permanent record deletion.

### Grant administration placement (2026-11-20)

IT grant controls belong to `/dashboard/users` inside the selected account's details under module access. The IT categories/catalog screen contains no account-grant administration. Only active SUPER_ADMIN accounts may open the user directory and read/change grants through the protected APIs. Moving the controls changes no account roles, stored grants or lifecycle rules. SUPER_ADMIN targets show their role-derived IT access rather than an editable grant.

## Historical three-role proposal (superseded)

The target proposed on 2026-11-13 had three account roles. The 2026-11-18 decision above supersedes it. It was never implemented by the directory UI change.

| Target role | Accepted responsibility |
| --- | --- |
| `SUPER_ADMIN` | Controls the whole system, privileged accounts, permission policy and security settings. |
| `ADMIN` | Operates all business modules and manages `USER` accounts and their module grants. Cannot manage privileged accounts, elevate its own role or change system security policy. |
| `USER` | Uses the capabilities assigned to the account. |

Record-level sensitive-data rules, grant semantics and mutation safeguards must be implemented and tested in the complete authorization slice before rollout. No role may read plaintext passwords, erase audit history or bypass security checks.

The `ADMIN` rollout is deferred to a separate complete vertical slice covering schema, migrations, authentication, server guards, UI visibility, tests and documentation. This change performs no schema migration or account writes. Do not grant `ADMIN` behavior through display labels or filters.

## Current implemented account model

Each account has exactly one role, `SUPER_ADMIN` or `USER`. The default is `USER`. HR, IT Access and KW Agent are modules, not account roles. Module grants are separate. IT grants are implemented by the IT asset slice, not the earlier read-only directory slice.

Only an authenticated, currently `ACTIVE` account may enter protected workspace pages. Check the canonical account in MySQL on each protected request. Do not authorize from client input or stale JWT role claims.

## User directory

This table records only the confirmed restriction that user administration belongs to `SUPER_ADMIN`. It does not approve broader access to sensitive business-module records.

| Requesting account | `users:read` | Page behavior | API behavior |
| --- | --- | --- | --- |
| No session, missing account, `PENDING` or `DISABLED` account | Denied | Redirect to login | `401` |
| `ACTIVE` `USER` | Denied | Access-denied view, no directory data | `403` |
| `ACTIVE` `SUPER_ADMIN` | Allowed | Read-only directory | `200` for valid input |

The directory may show account id, name, email, role and status. Password hashes, provider identities, session records and tokens must not be returned. All account statuses may appear in the directory; the active-account requirement applies to the requesting administrator.

The page and API must each enforce access on the server. Sidebar visibility is only a convenience. Directory responses must not be stored in shared caches.

## Historical placeholder and preview state

`/dashboard/agents` and `/dashboard/hr` are placeholder pages with a title and the shared workspace shell only. `/dashboard/it-access` is a synthetic UI preview, detailed below. Any authenticated `ACTIVE` account may view these pages and their sidebar links. Each page checks the current account on the server through `requireActiveUser`; unauthenticated, missing, `PENDING` and `DISABLED` accounts redirect to login. This does not grant access to module data or approve module permissions. No real business data, persisted mutations or module APIs are implemented. Approved module grants and server-side authorization are required before adding business features.

## Deferred operations

### IT synthetic UI preview (2026-11-17)

`/dashboard/it-access` now shows an explicitly labeled UI dashboard instead of an empty title. Separate preview routes under `/assets`, `/assets/new`, `/categories`, `/maintenance` and `/reports` share an IT-only sidebar plus Home. The layout and each page retain `connection()` + `requireActiveUser()` server checks: only currently active accounts may view them, including direct URL requests. Each page is checked independently because the layout persists during client navigation. All asset/repair/person/location data is synthetic and lives in `src/modules/it-access/demo-data.ts`; local form additions persist across module links in a client provider but disappear on reload. There are no real business reads, persisted writes, module APIs, notifications, uploads or downloads. Navigation replacement does not alter authorization. Module grants must be approved and enforced before connecting any real data. Agents and HR remain empty placeholders.

Account creation, editing, activation/deactivation, role changes and module-grant changes are not part of this read-only slice. Before implementing them, define the approved provisioning lifecycle, self-change and last-active-super-admin protections, audit persistence and retention, and any required account-linking workflow. Only `SUPER_ADMIN` may administer users, roles and module grants, but that restriction alone does not define the mutation workflows.

The historical preview notes above describe the earlier state, not the current IT backend. `ADMIN` remains unimplemented and unapproved under the latest policy. IT grants and backend routes are implemented; UI and release verification status belong in the diary and IT implementation plan.

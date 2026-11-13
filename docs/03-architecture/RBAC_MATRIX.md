# Workspace Core access policy

## Accepted target policy and deferred rollout

The accepted target policy on 2026-11-13 has three account roles. This target supersedes the earlier product decision but is not implemented by the directory UI change.

| Target role | Accepted responsibility |
| --- | --- |
| `SUPER_ADMIN` | Controls the whole system, privileged accounts, permission policy and security settings. |
| `ADMIN` | Operates all business modules and manages `USER` accounts and their module grants. Cannot manage privileged accounts, elevate its own role or change system security policy. |
| `USER` | Uses the capabilities assigned to the account. |

Record-level sensitive-data rules, grant semantics and mutation safeguards must be implemented and tested in the complete authorization slice before rollout. No role may read plaintext passwords, erase audit history or bypass security checks.

The `ADMIN` rollout is deferred to a separate complete vertical slice covering schema, migrations, authentication, server guards, UI visibility, tests and documentation. This change performs no schema migration or account writes. Do not grant `ADMIN` behavior through display labels or filters.

## Current implemented account model

Each account has exactly one role, `SUPER_ADMIN` or `USER`. The default is `USER`. HR, IT Access and KW Agent are modules, not account roles. Module grants are separate and are not implemented in the user-directory slice.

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

## Empty module routes

`/dashboard/it-access`, `/dashboard/agents` and `/dashboard/hr` are placeholder pages with a title and the shared workspace shell only. Any authenticated `ACTIVE` account may view these empty pages and their sidebar links. Each page checks the current account on the server through `requireActiveUser`; unauthenticated, missing, `PENDING` and `DISABLED` accounts redirect to login. This does not grant access to module data or approve module permissions. No business data, mutations or module APIs are implemented. Approved module grants and server-side authorization are required before adding business features.

## Deferred operations

Account creation, editing, activation/deactivation, role changes and module-grant changes are not part of this read-only slice. Before implementing them, define the approved provisioning lifecycle, self-change and last-active-super-admin protections, audit persistence and retention, and any required account-linking workflow. Only `SUPER_ADMIN` may administer users, roles and module grants, but that restriction alone does not define the mutation workflows.

The accepted target above does not change current runtime permissions. `ADMIN` and business-module grants are not implemented.

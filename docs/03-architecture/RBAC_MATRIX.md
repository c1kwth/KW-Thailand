# Workspace Core access policy

## Confirmed account model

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

## Deferred operations

Account creation, editing, activation/deactivation, role changes and module-grant changes are not part of this read-only slice. Before implementing them, define the approved provisioning lifecycle, self-change and last-active-super-admin protections, audit persistence and retention, and any required account-linking workflow. Only `SUPER_ADMIN` may administer users, roles and module grants, but that restriction alone does not define the mutation workflows.

No additional role or business-module permission is approved by this document.

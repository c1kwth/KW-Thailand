# Office Workspace — API Conventions
**Version:** 1.0 draft | **Scope:** Workspace Core | **Status:** `GET /api/users` implemented; other custom endpoints remain proposed

## Guidelines
- Use consistent JSON shapes, HTTP status codes and Zod validation for untrusted inputs.
- Authentication is required except approved sign-in/recovery callbacks.
- Check permission **inside** every protected endpoint/action, not only middleware or hidden UI.
- Use pagination/filter/search for larger admin lists; bound limits and sort keys.
- Never expose password hashes, OAuth tokens, session secrets or internal stack traces.
- Use idempotency for operations at risk of duplicate delivery when introduced; no webhook capability assumed for MVP.

## Proposed routes (not guaranteed by selected auth library)
| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/api/me` | authenticated | Own profile summary |
| PATCH | `/api/me` | authenticated | Editable own profile fields |
| GET | `/api/users` | `users:read` | Implemented read-only paginated user directory |
| POST | `/api/users` | `users:create` | Provision approved staff |
| GET | `/api/users/:id` | `users:read` | User detail |
| PATCH | `/api/users/:id` | `users:update` | Update state/basic fields |
| POST | `/api/users/:id/deactivate` | `users:deactivate` | Deactivate user |
| GET | `/api/roles` | `roles:read` | List role definitions |
| PUT | `/api/users/:id/roles` | `roles:assign` + target policy | Legacy draft only; multi-role replacement conflicts with the confirmed single-role model and is not implemented |
| GET | `/api/audit-logs` | `audit:read` | Restricted audit listing |

NextAuth.js owns the `/api/auth/*` callbacks and session endpoints. The custom staff login UI is `/login`; password reset and account linking are not implemented. Do not create a parallel auth API casually.

The current implemented account model has exactly one role per account, `SUPER_ADMIN` or `USER`. The accepted three-role target adds `ADMIN`, but its schema and authorization rollout are deferred to a separate complete slice. See `docs/03-architecture/RBAC_MATRIX.md`. Module grants are separate. Do not implement the legacy role-set draft above without replacing its contract and reviewing the mutation policy.

## Read-only user-directory contract

The first user-directory slice implements `GET /api/users` and the `/dashboard/users` page. Creation, edits, role/status changes and deletion are outside this slice. This section defines the implementation contract; verification results belong in the development diary.

- Resolve the current account from the authenticated session and MySQL before parsing directory filters or reading the directory.
- Missing, deleted, `PENDING` and `DISABLED` requesting accounts receive `401`. An `ACTIVE` `USER` receives `403`. Only an `ACTIVE` `SUPER_ADMIN` may list accounts.
- Accept `q` (trimmed search, at most 100 characters), `role` (`SUPER_ADMIN` or `USER`), `status` (`ACTIVE`, `PENDING` or `DISABLED`), `page` (decimal integer 1 through 1000, default 1), and `pageSize` (decimal integer 1 through 100, default 20). Missing or empty role and status normalize to `null`. `ADMIN` is not an implemented filter value.
- Reject duplicate or unknown query keys and invalid numeric forms rather than silently accepting them. Search only account name and email. Use fixed deterministic ordering.
- Return `{ "success": true, "data": { "items": [], "page": 1, "pageSize": 20, "total": 0, "query": { "q": "", "role": null, "status": null }, "summary": { "scope": "all_accounts", "total": 0, "active": 0, "pending": 0, "disabled": 0 } } }` on success. Each item contains only `id`, `name`, `email`, `role` and `status`.
- `total` counts accounts matching all filters. `summary` counts every account regardless of filters or pagination. Authorization precedes all directory counts and row reads. Filtered count, page rows and global status counts share a repeatable-read transaction.
- Return structured `400` errors for authorized requests with invalid filters. Denied requests remain `401` or `403` even if the filters are invalid.
- Send `Cache-Control: private, no-store` on JSON responses, including errors. Do not cache account-directory data in a shared cache.
- Use safe structured `500` responses for unexpected failures, with sanitized diagnostic logging. Never return raw Prisma errors or account credentials.

The active-account restriction applies to the requester. The administrator may see directory entries with any existing account status. No business-module data or grants are included.

## Success response sample
```json
{"success":true,"data":{"id":"usr_123","displayName":"Employee A"}}
```
## Error response sample
```json
{"success":false,"error":{"code":"VALIDATION_ERROR","message":"Invalid input","fields":{"email":["Invalid email"]}},"requestId":"req_example"}
```

## Suggested status mapping
`400` malformed/invalid input; `401` not authenticated; `403` authenticated but forbidden; `404` absent or intentionally hidden resource; `409` conflict; `429` throttled; `500` unexpected sanitized error. Field structure and status rules should be verified in implementation.

## Security and logging
Validate request body, query and params with Zod. Do not trust role identifiers or actor IDs provided by browser. Audit privilege changes (old/new role codes and actor) without personal secrets; log request-id, route, method, sanitized failure. Avoid returning sensitive HR fields via generic user APIs.

## Contract tests
Positive and negative auth cases, role-assignment escalation denial, invalid payload, invalid pagination, inactive-user access, duplicate invite, logout/session invalidation, structured error schema.

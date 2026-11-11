# Office Workspace — API Conventions
**Version:** 1.0 draft | **Scope:** Workspace Core | **Status:** Contracts proposed, routes not implemented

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
| GET | `/api/users` | `users:read` | Paginated user directory |
| POST | `/api/users` | `users:create` | Provision approved staff |
| GET | `/api/users/:id` | `users:read` | User detail |
| PATCH | `/api/users/:id` | `users:update` | Update state/basic fields |
| POST | `/api/users/:id/deactivate` | `users:deactivate` | Deactivate user |
| GET | `/api/roles` | `roles:read` | List role definitions |
| PUT | `/api/users/:id/roles` | `roles:assign` + target policy | Replace approved role set |
| GET | `/api/audit-logs` | `audit:read` | Restricted audit listing |

Authentication endpoints (Google OIDC callbacks, password login/reset, logout and sessions) are **library-dependent**. Specify after choosing identity implementation; do not create a parallel auth API casually.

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

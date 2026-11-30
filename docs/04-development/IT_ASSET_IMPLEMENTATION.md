# IT asset implementation

## Approved scope

On 2026-11-18 the user approved persistent IT asset management, individual READ or MANAGE module grants administered by SUPER_ADMIN, custodians without Workspace login accounts, and files stored in a project-local folder. System Access is excluded. Account roles remain SUPER_ADMIN and USER.

Per the 2026-11-20 storage request, private image bytes belong in project-root `Storage/it/<categoryId>/<assetTag>/<photoId>.webp`, outside `public` and ignored by Git. This supersedes the original `.workspace-data/it/` location. Production backup, restore and deployment are not authorized by this work.

## Execution checklist

- [x] Read the Principles section of the poteto-mode skill.
- [x] Phase A: Frame.
- [x] Phase B: Design the workflow.
- [x] Phase C: Run the loop.
- [x] Phase D: Keep the audit trail.
- [x] Phase E: Verify and hand back (isolated local slice; no production release).

Each implementation unit ends with its own checks. No commit, production migration, deployment, account grant change or real notification is implicit.

1. Establish domain contracts, default-deny grants, additive schema and migration SQL. Verify unit tests and Prisma schema before integration.
2. Implement transactional catalogs, custodians, asset metadata and lifecycle operations with persistent activity audit. Verify state transitions, invalid input, concurrency and denied requests.
3. Implement private project-local images and CSV reports. Verify file validation, ownership, traversal denial and spreadsheet-formula handling.
4. Replace browser-only mutation state with authorized server requests while keeping the accepted layout. Add grant administration, catalog management, custodians, assignment/return, repairs and retirement controls.
5. Run isolated MySQL and authenticated browser verification. Review independent findings and record operational gaps rather than claiming production readiness.

## Definition of done

Synthetic integration records survive reload. A READ account cannot mutate. An ungranted or disabled account cannot read assets, export CSV or obtain photos. Only SUPER_ADMIN changes grants. Concurrent assignment attempts cannot create two open assignments. Metadata changes do not bypass lifecycle operations. A successful mutation and its audit event commit together. Private files are unavailable through public URLs. Lists are bounded and paginated. The accepted dark desktop/mobile UI remains usable.

## Design synthesis

Two read-only candidates compared typed business commands with resource-oriented REST. Both preserve identity-owned grants, explicit lifecycle transitions, transactional audit and private attachments. This implementation uses one concrete typed IT command boundary for current operations, bounded read endpoints, and separate photo/export routes. The command discriminant is a closed Zod union, not an arbitrary database operation. UI callers submit one business action rather than coordinating asset/history writes.

The REST candidate contributes explicit query contracts and separate photo/report authorization. Asset version checks reject stale writes. Reference records use stable IDs and archive flags. Custodians never create login accounts. Existing UI names are display values, not foreign keys.

The default configured Grok and Claude models were not available. Explorers/design candidates inherited the chat model. No cross-model verdict is claimed. Main-session synthesis checked security boundaries, transaction ownership, data minimization and caller complexity. Independent review follows implementation.

## Development defaults

These are conservative implementation defaults, not company accounting or HR policy. Optional nonempty serials are unique after normalization. Asset IDs are opaque and tags are generated server-side. Assignment requires an available asset and an active custodian. Return closes custody before equipment becomes available. Repairs start on available assets, so assigned equipment must be returned first. Retirement requires no open custody or repair. Records are archived rather than deleted. No retention purge or automatic external message is introduced.

READ permits viewing the IT inventory and attachments. MANAGE adds asset/catalog/custodian/lifecycle actions and exports. Only SUPER_ADMIN administers grants. HR privacy permissions are unchanged.

## Evidence and blockers at start

Baseline `npm test` passed 106 tests. `npx tsc --noEmit` passed. A credential-safe environment check found a loopback MySQL URL and non-production mode. No database records were read. Docker CLI exists, but the Docker daemon is not running. An isolated database must be established before real integration tests. Product scope and operations folders referenced in AGENTS.md are absent. The existing RBAC document's deferred ADMIN proposal conflicts with the current two-role requirement and will not be implemented.

Decision trail is `docs/04-development/IT_ASSET_DECISIONS.tsv`.

## Current verified checkpoint

The isolated Docker MySQL gate is resolved. Migrations were applied only to `office_it_test` on loopback port 3308. Backend integration passed 15 tests, including photo lease expiration, permission revocation during finalization and lookups beyond the bootstrap cap. Unit checks passed 123 with one Windows symlink skip. Full lint and production build/postbuild passed. Authenticated Chrome UI, HTTP, administrator and response-loss regressions passed against the actual standalone server. The implemented local slice is verified, not deployed or production-certified. Final evidence and remaining limits are in `docs/diary/2026-11-19.md`.

The independent backend review's three findings were addressed with expiring PENDING reservations, searchable catalog pages/totals and strict 500-character assignment notes. No failed files or historical records were deleted. Production operations remain gated by `docs/05-operations/IT_ASSET_STORAGE.md`.

Independent UI review led to a shared pre-dispatch pending-create registry, explicit receipt reconciliation, locked uncertain grant/lifecycle forms, a generation guard for bootstrap and bounded filter controls. Browser tests exercise the remount/recovery and lost-grant-response paths. These were same-model independent reviews, not a cross-model verdict.

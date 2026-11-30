# IT Assets UI handoff

## Goal and scope

Connect the accepted dark IT Workspace UI to the real IT APIs. Preserve the compact header, scoped IT accent, dashboard charts, directory table, date picker, image picker, and responsive navigation.

This work edits only `src/modules/it-access/components/**`, `src/app/dashboard/it-access/layout.tsx`, and this document. It does not change `asset-preview.ts`, fixtures, shared primitives, server services, APIs, schema, configuration, or tests. The parent session owns database and authenticated browser verification.

## Work checkpoint

- Blocking first steps. Read `AGENTS.md`, the requested poteto skill, the actual service and command types, RBAC policy, design tokens, and installed Next layout and Image documentation before edits.
- Independent workstreams. The parent owns backend contracts. The UI consumes those contracts without editing them. Another agent owns integration tests.
- Shared mutable state. Only the assigned UI files and this handoff belong to this worker. Existing unrelated uncommitted changes remain intact.
- Smallest safe decomposition. One worker integrates provider, directory, forms, catalog management, grants, and export because these share UI request and refresh behavior. No nested agents, database commands, environment edits, deployment, or commit.

The architecture comparison was local because the task forbids nested agents. A provider holding the entire asset register would make server pagination and totals unreliable. The chosen provider holds bootstrap metadata and a refresh revision. Each list and detail owns its bounded API query.

## Implemented behavior

- The layout fetches real `ItBootstrap`. The layout and each page's `ProtectedItPage` independently call `itService.access(actor.id)`. Creation requests `MANAGE`. Module denials render `ItForbidden`, not a redirect to the same module.
- `ItPreviewProvider` retains its existing name for its callers but holds real bootstrap data. Route changes recheck bootstrap and withhold mutation controls until that route's access is refreshed. Refresh failures are visible. A refresh that returns 401 or 403 removes module content.
- `AssetDirectory` sends search, repeated category/location/status IDs, direction, page, and pageSize to the server. Page sizes are 5, 25, 50, and 100. Counts come from the API, not the loaded page.
- Detail sheets fetch the asset again and show private photos, actual assignment and repair history, activity, and the API's history-truncation warning.
- `MANAGE` users can create assets, edit metadata, assign, return, open or close repair work, retire available assets, and upload photos. Retirement requires a separate confirmation and reason. Available transitions match the domain state machine. READ users do not see mutation controls.
- Asset creation uploads files individually as raw POST bodies only after the create command succeeds. Partial failure identifies that the asset exists, states the confirmed photo count, stops remaining uploads, and directs the user to inspect the register. The create form cannot submit the same asset again after creation succeeds.
- Category, location, and custodian management support server search, pagination, create, update, archive, and restore. Custodians remain separate from login accounts. Searchable pickers use the paginated catalogs API rather than depending on the first 200 bootstrap items.
- Catalog pickers now show one labeled trigger on the form. Search and any necessary pagination appear inside the shared Combobox popup. Empty category/location catalogs offer inline creation using the existing catalog dialog; zero-result counters and permanently disabled pagination are no longer shown as form fields. Required references are labeled with an asterisk, and form rows align at the top.
- SUPER_ADMIN manages READ, MANAGE or NONE under `/dashboard/users` -> selected account details -> module access. The earlier grant directory embedded in IT catalog management was removed on user request. Account roles are not changed.
- Dashboard totals, category counts, activity, and the repair list come from bootstrap. Capped catalog and repair lists explicitly disclose partial results. The directory discloses that its convenience dropdown filters contain only the first bootstrap catalog batch.
- CSV export supports assets, assignments, and repairs. The directory exports all results matching its current filters, not the selected rows or current page. Errors, including the 10,000-row cap, stay visible in the UI. READ users see export-permission guidance instead of download controls.

## Request contracts

`itRequest<T>` consumes `{success:true,data}` or `{success:false,error:{code,message}}`. GET requests use same-origin credentials and no-store. Command writes use JSON and a UUID `idempotency-key`.

`useItCommand` retains the UUID for an unchanged serialized payload after a network, invalid-response, or server error. A create is registered before dispatch in a shared browser-memory registry. A changed create is blocked across component remounts while the prior request is pending. `PendingCreates` lets the operator reconcile the exact stored command and receipt before another create. Mounted hooks also retain their own attempt key after panel reconciliation, so a later click cannot generate a new create key. Definitive 4xx responses release pending state. The server owns receipt scoping and durable idempotency.

Uncertain asset, catalog, lifecycle and grant forms lock editable fields, while an explicit retry remains available. A changed unresolved payload is rejected centrally, not silently replaced with the original. Pending state does not survive a full reload; inspect the register before starting another create after an ambiguous reload.

Photo uploads are not idempotent commands. Their UI never automatically retries an uncertain upload. The user must reload and inspect existing photos first. Private photo URLs use unoptimized `next/image` because the image optimizer does not forward the required session cookie.

The UI consumes these backend additions from the parent session.

- `GET /api/it/catalogs?kind=category|location|custodian&q=&page=&pageSize=25` returns `{items,total,page,pageSize}`.
- `GET /api/it/assets/{id}` returns `{asset,assignments,repairs,activity,historyTruncated}`.
- Bootstrap includes `catalogTotals` and `repairTotal` in addition to the original metadata.
- `GET /api/it/reports?kind=assets|assignments|repairs` accepts the asset filters and returns CSV for MANAGE users.

## File ownership and execution flow

| File under `src/modules/it-access/components/` | Concrete callers, input, processing, and output |
| --- | --- |
| `it-preview-page.tsx` | Each IT route calls `ItPreviewPage(view)`. Server `ProtectedItPage` checks the active actor and current IT access, then returns `ItWorkspace` JSX or `ItForbidden`. Unexpected errors propagate to Next. |
| `it-forbidden.tsx` | Server guards and the client provider call `ItForbidden`. It returns denial JSX and a Workspace link without redirecting. |
| `it-preview-provider.tsx` | The server layout passes serialized `ItBootstrap` as `initial`. Client `ItPreviewProvider` owns bootstrap, notices, and revision. `useItPreview` exposes them to its descendants. `refresh` fetches bootstrap, records failure or denial, and invalidates bounded queries. |
| `it-api.ts` | Client components call `itRequest`, `useItQuery`, `useItCommand`, and `errorMessage`. `itRequest` returns typed response data or throws `ItRequestError`. `useItQuery` ignores results for an unmounted or superseded request and exposes retry. `useItCommand.run` posts the typed `ItCommand` union and returns `{id}` or null with a visible error. |
| `it-workspace.tsx` | Server page passes `view` into client `ItWorkspace`. It chooses the existing route view, renders notices and refresh, and uses router navigation after creation. |
| `it-header.tsx` | The shell calls `ItHeader`. It reads pathname and provider permissions. It renders the accepted heading and only eligible creation controls. |
| `it-metrics.tsx` | `ItWorkspace` calls `ItMetrics`. It renders `bootstrap.summary` through the existing `MetricCard`. |
| `it-dashboard.tsx` | `ItWorkspace` calls `ItDashboard`. `StatusChart` uses full summary counts. `CategoryChart` uses bootstrap category counts and discloses its partial catalog. Recent repairs and activity use the actual DTOs. |
| `asset-filters.tsx` | `AssetDirectory` passes filter values and callbacks to `AssetFilters`. Inline search and checkbox handlers update the directory's query state using actual catalog IDs. It does not filter asset rows locally. |
| `asset-directory.tsx` | `ItWorkspace` calls `AssetDirectory`. `assetQueryString` converts the directory filter shape to repeated API parameters. Query results feed the table and pagination. Row handlers pass the selected asset ID to `AssetDetail` in a sheet. |
| `asset-detail.tsx` | Directory and maintenance call `AssetDetail(id)`. It fetches latest detail and renders history. `AssetActions` converts form state to the exact command union with `expectedVersion`. `PhotoUpload` validates selected files, posts raw bytes sequentially, and blocks uncertain retries until reload. Successful actions refresh bootstrap and detail. |
| `asset-form.tsx` | Create view and detail editing call `AssetForm`. Its draft contains brand, model, categoryId, locationId, serial, purchase and warranty dates, notes, and local File objects. Inline handlers update draft values. `submit` validates required references and dates, posts create or update, then uploads create photos. It returns navigation through `onSaved`, not by treating JSX or a function reference as persisted data. |
| `catalog-picker.tsx` | Asset form and assignment controls call `CatalogPicker`. A shared Combobox trigger opens a popup containing remote search and conditional pagination. Selection returns the actual catalog ID and preserves its label across result pages. Only active rows are selectable. Explicit disabled state blocks the entire picker during saves. Empty catalogs compose the existing `CatalogEditor` outside the popup, preserving the asset draft during inline creation. |
| `catalog-management.tsx` | `CategoryOverview` calls `CatalogManagement`. Its handlers choose catalog kind, search, and page. `CatalogEditor` opens the shared dialog. `CatalogEditorForm` builds the specific create or versioned update command and closes only after refresh. |
| `category-create-dialog.tsx` | Header calls `CategoryCreateDialog`. It composes `CatalogEditor` for category creation instead of maintaining a second form. |
| `src/modules/identity/components/user-module-access.tsx` | `UsersTable` mounts `UserModuleAccess(user)` inside account details. It reads the exact account grant through the public `/api/it/grants?userId=...` contract and submits the existing `grant.set` command with a stable retry key. It does not import the IT client provider or private hooks. |
| `report-export.tsx` | Directory and report cards call `ReportExport`. The click handler fetches CSV with current filters, downloads a Blob URL, and revokes it. JSON API errors remain visible instead of navigating away to an error document. |
| `secondary-views.tsx` | `ItWorkspace` calls `CategoryOverview`, `MaintenanceOverview`, or `ReportCatalog`. They consume bootstrap records, compose paginated management and export controls, and open actual asset details for repair records. |
| `asset-images.tsx` | Asset form and detail upload call `AssetImages`. `selectFiles` applies existing pure image validation plus remaining photo capacity. `AssetImageGallery` and `AssetThumbnail` own temporary Blob URLs and remove actions. Disabled state also blocks drag/drop mutations. |

`src/app/dashboard/it-access/layout.tsx` remains the server boundary. It performs canonical access checks and bootstrap reads before serializing data to the client provider. Browser commands never import Prisma or directly persist records. Persisted values come only from the parent-owned server services.

## Checks run

- `npx tsc --noEmit` initially passed. A later parallel run failed with a Node heap allocation error, not a TypeScript diagnostic.
- `node --max-old-space-size=768 node_modules/typescript/bin/tsc --noEmit` passed after rerunning sequentially.
- `npx eslint src/modules/it-access/components src/app/dashboard/it-access` passed after replacing the private-photo img with unoptimized Next Image. No blanket lint suppression was added.
- The final low-memory lint invocation is `node --max-old-space-size=512 node_modules/eslint/bin/eslint.js src/modules/it-access/components src/app/dashboard/it-access`.
- A broad temporary test compilation also hit heap exhaustion when checks ran in parallel. The focused command below compiled successfully instead.
- `node --max-old-space-size=512 node_modules/typescript/bin/tsc --target ES2022 --module commonjs --moduleResolution node --esModuleInterop --strict --skipLibCheck --outDir "C:\Users\Nopparat\AppData\Local\Temp\opencode\it-ui-check-20261118" tests/asset-preview.test.ts` passed.
- `node --test "C:\Users\Nopparat\AppData\Local\Temp\opencode\it-ui-check-20261118\tests\asset-preview.test.js"` passed all seven existing preview-helper tests. These prove preserved pure helpers, not authenticated UI integration.

## Remaining verification and limitations

Authenticated browser QA, HTTP authorization tests, database integration, production build, breakpoint checks, OS color-scheme checks, and deployment were not run by this worker. The parent session owns those checks. No browser behavior is claimed verified here.

Pending command keys do not survive a full browser reload. Use the pending-command panel or unchanged retry before reloading, or inspect the register before another create. Catalog filters in the directory show the initial bounded batch and disclose that limitation. The paginated catalog management and creation/assignment pickers can access later batches. Maintenance shows only the latest bounded repair list and discloses this limitation; full bounded exports are available to MANAGE users. Search requests are race-safe but are not debounced.

Parent-session browser verification is now recorded in `docs/diary/2026-11-19.md`. It covers the actual standalone server, not a substituted preview. `PreviewSelect` rejects framework registration fallback events rather than treating them as user choices. This follows installed Base UI behavior in `select/positioner/SelectPositioner.js`. The bootstrap provider uses one shared generation counter for effect and explicit-refresh requests. Directory filters enforce the API's 100-character search and 20-reference selection limits.

The next browser pass should exercise READ, MANAGE, and SUPER_ADMIN accounts, concurrent version conflicts, lost command responses, failed photos after successful creation, paginated catalogs beyond 200 records, filtered CSV cap errors, direct denied URLs, keyboard dialogs, and desktop/mobile layouts.

## คำอธิบายสำหรับผู้เริ่มต้น

ข้อมูลเดินจาก server layout ไป `ItPreviewProvider` เป็น DTO ไม่ใช่การเปิดให้ browser เข้าฐานข้อมูลโดยตรง หน้าแต่ละหน้าดึงรายการแบบแบ่งหน้าเอง และใช้ยอดรวมจาก API จึงไม่เอาจำนวนแถวในหน้าปัจจุบันไปแสดงเป็นยอดรวมทั้งหมด

เมื่อกดบันทึก `AssetForm.submit` สร้างข้อมูลชนิด `ItCommand` แล้วส่ง JSON ผ่าน `useItCommand.run` ตัว `type` ของคำสั่งบอก server ว่าจะสร้าง แก้ไข มอบหมาย หรือซ่อม `expectedVersion` ช่วยตรวจว่ามีคนอื่นแก้ข้อมูลก่อนเราหรือไม่ ถ้ามี ระบบแสดงข้อผิดพลาดและให้โหลดข้อมูลล่าสุด ไม่เขียนทับเงียบ ๆ

หลัก Model the Domain ทำให้ปุ่มดำเนินการใช้ตาราง `actions` ตามสถานะจริง แทนการกระจายเงื่อนไขไปหลายหน้า หลัก Make Operations Idempotent ทำให้คำสั่งเดิมใช้ UUID เดิมเมื่อผลตอบกลับไม่แน่นอน รูปภาพเป็นอีกคำขอหนึ่งที่ไม่มีสัญญานี้ จึงไม่ลองอัปโหลดซ้ำอัตโนมัติ และไม่สร้างอุปกรณ์ใหม่เมื่อรูปบางรูปผิดพลาด

การซ่อนปุ่มเป็นเพียง UX สิทธิ์จริงยังตรวจที่ server ทุกคำขอ การตรวจ TypeScript และ lint ที่ผ่านไม่ได้ยืนยันว่าทุก interaction ใน browser ทำงานถูกต้อง จึงแยกสถานะ implemented ออกจาก browser verified ไว้ชัดเจน

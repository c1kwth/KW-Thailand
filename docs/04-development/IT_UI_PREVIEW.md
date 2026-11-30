# IT UI preview

## Scope and decisions — 2026-11-17

The user approved IT UI implementation with a restrained blue/cyan accent on the existing dark workspace and maintainable components. In the follow-up, they requested a compact header, smaller metrics, a Filter dropdown, module-specific sidebar and distinct pages including a dashboard. The large hero description and full-width disclaimer were removed. A small UI Preview badge and local-add feedback retain the non-production distinction.

This is a synthetic asset-focused prototype, not approval of business rules, accounting policy, database models, module grants or production rollout. System-access management is deferred. No real employee names, asset data, API mutations, uploads, notifications or export claims. New assets start available/unassigned. Data lives in browser memory and resets on full reload or leaving the IT layout; filters and selection reset when leaving the directory. Browser validation is a UX aid, not a server security boundary.

## Routes and navigation

| URL | Content |
| --- | --- |
| `/dashboard/it-access` | Dashboard: compact metrics, status donut, category bars, repair follow-up and sample history |
| `/dashboard/it-access/assets` | Search, dropdown filters, sortable/paginated register, selection and detail Sheet |
| `/dashboard/it-access/assets/new` | Local-only creation form and live text preview |
| `/dashboard/it-access/categories` | Counts by category from the same local assets |
| `/dashboard/it-access/maintenance` | Static synthetic repair history |
| `/dashboard/it-access/reports` | Report catalog; exports disabled |

Within IT the sidebar shows five task links plus Home to `/dashboard`. Creation remains a distinct URL but is entered only through an Add Asset button; the asset link remains highlighted on creation. Account and sign-out controls remain. Optional `navigation`, `workspaceLabel` and `headerContent` shell props preserve defaults for other modules. `ItHeader` places the page title and contextual action in the top 64px bar, with a smaller breadcrumb. Category pages show Add Category instead of Add Asset.

## File and execution flow

```text
src/app/dashboard/it-access/layout.tsx (server)
  ItLayout → Suspense → ProtectedItLayout
    connection → requireActiveUser → ItPreviewProvider
      WorkspaceShell (navigation: ItNavigation; headerContent: ItHeader)
        provider owns assets + categories + activities + notice
        each page.tsx (server) → ItPreviewPage → ProtectedItPage
          connection → requireActiveUser → ItWorkspace(view)
            useItPreview → assets/notice/addAsset
            ItMetrics → summarizeAssets → MetricCard
            ItDashboard → status/category charts + follow-up
            AssetDirectory → AssetFilters → filterAssets → sort → page → Table
            AssetForm → draft → onPreview → addAsset → router.push(assets URL)
            CategoryOverview / MaintenanceOverview / ReportCatalog
```

- `asset-preview.ts`: `AssetPreview`, `AssetStatus`, `AssetFilters` are TypeScript contracts, not database models. `filterAssets` combines search/category/status/location; `summarizeAssets` derives counts. Both are pure client/Node-test functions.
- `demo-data.ts`: synthetic assets, categories, locations and repair history. No database query.
- `navigation.ts`: `itPages` defines six routes, `itNavigationItems` excludes creation, and `isItNavigationActive` highlights the asset parent while creating. Home exits the module; link clicks close the mobile drawer.
- `it-preview-provider.tsx`: `ItPreviewProvider` owns assets, categories, recent local activities and feedback. `addAsset` assigns a `DEMO-` ID and starts available/unassigned. `addCategory` trims and deduplicates names. Both add local activity feedback, not persistent audit records. `useItPreview` returns the context or throws a developer error outside its provider. `ItHeader` and route views share this provider.
- `it-preview-page.tsx`: `ItPreviewPage` wraps the async `ProtectedItPage` in Suspense. Every page checks the current active account independently because layouts persist across navigation. No module grants or real business data are added.
- `it-workspace.tsx`: `ItWorkspace(view)` reads context and composes one route's content. `view` comes from the route, not a local tab. Form callbacks invoke `addAsset` then `router.push`; cancellation navigates back without writing.
- `it-metrics.tsx`: `ItMetrics(assets)` derives four compact counters and composes `MetricCard`. `preview-primitives.tsx` also contains `StatusBadge`, form-only `PreviewSelect` and `EmptyPreview`.
- `it-dashboard.tsx`: charts derive from assets and shared categories. Recent Activities includes synthetic repair events and local add-asset/add-category events. This is not an audit log. Zero-count datasets avoid division by zero; percentages use one decimal.
- `asset-filters.tsx`: shared dropdown checkbox items select multiple categories/statuses/locations without closing. Empty arrays mean all; values OR within a group and groups AND together. Active chips clear one value. Every callback resets pagination to page 1; this is a local UI contract, not an API change.
- `asset-directory.tsx`: `updateFilter` changes filters/page, `toggleSelection` changes selected IDs, sort/page controls change local state, detail controls put an asset into the shared Sheet. Closing the Sheet clears the selection for details, not checkbox selection. No record mutations.
- `asset-form.tsx`: separate required brand/model fields replace name. `getModelSuggestions(assets, brand)` returns normalized-brand matches, deduplicated case-insensitively, including local additions. Shared Combobox allows new free text; both selected and typed values are controlled to prevent stale selection replacing custom text on blur. Brand changes clear the model. Submit composes display name, normalizes serial, validates dates and sends the draft/File references to the provider, never an HTTP upload.
- `asset-images.tsx`: `AssetImages` composes a shared Button dropzone and hidden file input, add/remove thumbnails and inline errors. UI limits: 5 JPEG/PNG/WebP files, 8 MiB each, nonempty. This is browser-only validation, not content-security validation. `AssetThumbnail` allocates a blob URL in an effect and revokes it on change/unmount. `AssetImageGallery` is reused in the detail Sheet. File objects remain only in memory; there is no remote request, resize claim or storage endpoint.
- `category-create-dialog.tsx`: shared Dialog form validates trimmed nonempty/unique category names, then adds to the same provider. New categories appear in cards, chart, form and filters. Cancel/Escape discards the draft. Full category persistence/edit/delete remain deferred.
- `date-picker.tsx`: shared Date Picker composed from shadcn Base UI Popover and Calendar. Form ISO date strings are parsed/formatted locally (not UTC-shifted); Thai labels, clear action and warranty minimum date preserve behavior. Repository scan found only these two native date inputs and no time inputs; no speculative time field was added.

The server returns JSX through the existing shell. No JSON endpoint, auth policy, persistence service, schema or migration is introduced. `requireActiveUser` retains its existing login redirect behavior. Hidden navigation is not authorization.

## UI implementation and impact

- `.it-workspace` in existing `globals.css` scopes primary/focus/sidebar accents. IT navigation repeats this class locally so its accent survives mobile Sheet portals. Other modules keep default tokens.
- Existing shadcn Base UI controls, Card and Lucide are reused. No shared primitive was modified. Shared shell changes are optional composition props only.
- Initial chart registry lookup failed; dashboard still uses native SVG inside shadcn Card, not shadcn Chart. Later successful registry dry-runs/views supplied the required Combobox, Calendar and Popover compositions. Existing controls were preserved. Added only `react-day-picker@10.0.2` and `date-fns@4.4.0`, both MIT, required for Calendar; published React peer range supports the installed React. Date Picker is the shared Calendar/Popover composition, not a separate external library.
- Tables scroll internally on mobile, metrics use two mobile/four desktop columns, dashboard/form panels stack. Fixed dark mode and reduced-motion rules remain.

## Verification — follow-up

- `npx next typegen` refreshed route declarations after an initial `npx tsc --noEmit` failed on stale generated dev route types. Subsequent `npx tsc --noEmit` passed.
- `npm run lint`: passed.
- `npm test`: 103 passed, including fixture/filter/summary tests and a new test ensuring one selected navigation link per route.
- `npm run build`: blocked in prebuild by Windows `EPERM` renaming the Prisma engine DLL. No running user process was stopped and no database command/migration was run.
- `npx next build`: passed using the already generated Prisma Client, including all six IT routes. Existing ignored external lockfile warning remains. This does not resolve the prebuild file lock or prove deployment readiness.
- `git diff --check`: passed, LF/CRLF conversion warnings only.

### Browser evidence

Used a new temporary Next QA harness under `C:/Users/Nopparat/AppData/Local/Temp/opencode/it-ui-qa-20261117` importing the actual IT components and shared sidebar primitives, with synthetic data only. It does not bypass authentication in the repository or expose a public preview route. The harness uses system-font fallbacks, not production next/font downloads, and substitutes a basic shell header/account area.

Command: `node verify.mjs` from that directory, Chrome headless via CDP. Passed at 1440×1000 and 390×844: one active route, header 64px/metric cards 78px, desktop/mobile status dropdown filtering, chip clear, details and Escape, local form addition retained across route links, fixed dark under light/dark OS preference and reduced-motion emulation, mobile drawer closing on navigation, and no document-level horizontal overflow. No browser runtime exceptions. Dashboard/filter/mobile/sidebar screenshots saved beside the harness directory as `it-routed-*.png` and inspected.

Initial harness checks failed because of a Windows absolute alias then blocked dev resources on a mismatched host. Corrected only the temporary harness aliases and used `localhost`; final run passed. These were QA setup failures, not changes to production authentication.

Not verified: sign-in/out and actual account redirects through the full authenticated app, production-font visual metrics, complete keyboard/focus matrix, and production deployment. Existing identity unit tests are not IT auth integration tests. Before real data, approve module grants/workflows and add server validation, audit, retention and authorization/E2E coverage.

### Form and navigation refinement verification

- Final `npx tsc --noEmit`, `npm run lint`, `npm test` (106/106) and `npx next build`: passed. These are the latest checks, superseding the earlier 103-test count. `git diff --check` has line-ending warnings only.
- `npm install react-day-picker@10.0.2 date-fns@4.4.0 --save-exact` exceeded its tool timeout but package/lockfile changes completed; `npm ls react-day-picker date-fns --depth=0` verified both exact versions. Lockfile diff was limited to the two dependencies and their required entries. No unrelated upgrade was introduced. Registry lookups transiently failed, then dry-runs and source inspection succeeded before adding the required components.
- `node verify-refinements.mjs` in the same isolated QA harness passed, no runtime exceptions: direct creation page (provider regression), selecting a suggested model, changing brand, retaining arbitrary new model text after blur, shadcn calendar selection, no native date/time inputs, selecting/removing/dropping a valid local PNG, rejecting SVG, viewing retained photos in the asset detail Sheet, multiple simultaneous checked statuses, category creation and updated cards, latest-activity updates, top-bar title, mobile form/dashboard overflow and mobile calendar popup bounds. Inspected `it-refined-*.png` screenshots at 1440px and 390px.
- Fixed an intermediate runtime regression reported by the user: `AssetForm` read categories before the provider exposed that field. Completed the provider contract and verified direct navigation. Fixed a browser-discovered combobox stale-selection reset by controlling both selected and typed values. Some QA iterations also needed to wait for closing overlays before clicking the next control; final run passed.
- Photo validation is deliberately local and metadata-based. No malware/content verification, compression, upload, remote storage, durable categories or persistent activity audit is claimed. Full authenticated app E2E and the earlier prebuild engine-lock issue remain outside these verified results.

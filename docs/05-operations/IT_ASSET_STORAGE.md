# IT asset storage and release checks

This is an implementation handoff, not evidence of production readiness or approval to deploy.

## Build artifact boundary

`next.config.ts` excludes `Storage` and the legacy `.workspace-data` directory from output-file tracing across routes. `image-store.ts` also marks its validated runtime-file read with the installed Turbopack tracing directive, because these files are not bundled inputs. Next otherwise traced private runtime photos into standalone output during local verification. `npm run build` runs `scripts/prepare-standalone.mjs` afterward. It fails if either private directory is present, removes only generated standalone `.env` copies, and copies static/public assets for the minimal server. Original environment files and runtime images are not modified. Supply secrets at runtime. Do not distribute a raw standalone directory produced by bypassing this postbuild step.

The guard affects all routes' packaging but excludes only private runtime-data directories. It does not change HR/KW Agent behavior or authorization. Production-style local QA runs `.next/standalone/server.js` against the explicitly isolated test database. This is not deployment to the company server.

## Data and files

MySQL owns asset, catalog, custody, repair, grant, audit and retry-receipt records. The current image layout is:

```text
Storage/
  it/
    <categoryId>/
      <assetTag>/
        <photoId>.webp
    _legacy/
      <old-uuid>.webp
```

Category IDs are stable, not editable category names. The item directory is the immutable asset tag. A photo's relative path is reserved in MySQL before bytes are written. Later category/name edits do not rename files or invalidate the persisted photo path. New uploads use the asset's category at upload time. Existing flat UUID keys remain readable, including files preserved under `_legacy`.

`resolveItStorageDirectory` maps normal development cwd to `<project>/Storage/it`, and local `.next/standalone` cwd back to that same project-root path. A standalone deployment copied to `/app` uses `/app/Storage/it`. The directory is excluded from Git, Docker build context, standalone output and `public`. A release must mount a stable writable persistent `Storage` directory and verify ownership for the application account. Do not serve it with a public reverse-proxy alias. Only `Storage/.gitkeep` is tracked.

`node scripts/migrate-it-storage.mjs` preserves legacy images without database changes. It checks the two known old runtime locations, refuses symlink paths, verifies file hashes and rejects name collisions instead of overwriting. It copies files into `Storage/it/_legacy`, or moves matching flat copies already in `Storage/it` there. Original images under `.workspace-data` are retained. Re-running is safe for files already present. It does not migrate unknown deployment locations or delete originals.

The application creates private directories and files where the OS supports POSIX permissions. Validate actual Windows ACLs or Linux ownership for the deployment account. Do not allow untrusted users to replace storage directories or their ancestors. File path guards cannot eliminate hostile directory-swap races on an untrusted filesystem.

Uploads reserve a database row and random filename before writing. Bytes are decoded, normalized, written to an exclusive temporary file, synced and renamed. Finalization rechecks permissions and writes the READY state plus audit together. Only READY rows are downloadable. Filesystem writes and MySQL cannot share a transaction. Failed uploads retain a FAILED row and any corresponding file, without exposing it. A crash may leave PENDING rows, own temporary files or bytes needing operator review. No automatic destructive cleanup or purge exists.

When a new upload starts on an asset, PENDING reservations older than 15 minutes are conditionally marked FAILED and audited. This releases quota without deleting bytes. Finalization requires the reservation still be PENDING, so an expired upload cannot become downloadable afterward. Before production, define a reviewed recovery procedure for missing READY files and retained failed bytes. Back up and restore the database and private image directory as a coordinated set. Preserve filenames. Do not treat a Docker volume as a backup. File and audit retention, purge privileges and disk monitoring remain unresolved.

## Safe development verification

`node tests/start-it-mysql.mjs` creates a new isolated MySQL container at loopback port 3308 and writes ignored `.env.it-test`. It does not migrate the configured original database. If the port is occupied, investigate rather than removing a container or reusing a different database.

`node tests/run-it-integration.mjs` loads that private file, verifies the exact loopback host/port/database and runs synthetic integration records. Tests leave database records for inspection; temporary image directories are removed by their owning tests. Never point tests at company records. The earlier `prepare-it-database.mjs` approach could not reach configured MySQL and is not needed for the working Docker workflow.

## Release gates still open

- Confirm runtime, Node/MySQL versions, persistent working directory and deployment ownership.
- Review migration SQL, recovery plan, backup and actual restore rehearsal before applying production migrations.
- Verify HTTPS, cookie settings, trusted exact Origin behind the real reverse proxy, request limits and rate limiting.
- Verify authenticated browser journeys, disabled-account denial and manually crafted unauthorized APIs against the deployed artifact.
- Decide retention and access to IT custody/personnel details, audit events, image failures and retry receipts.
- Review dependency vulnerabilities without applying unrelated forced upgrades.

No production migration, deployment, real account provisioning or cleanup is authorized by these instructions alone.

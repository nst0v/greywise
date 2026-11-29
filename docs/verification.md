# Foundation verification — 2026-11-29

- Node 22.23.5 and pnpm 10.34.9; frozen-lockfile installation succeeds.
- `pnpm db:fresh` applies the generated foundation migration and creates the local bootstrap admin.
- `pnpm dev` waits for services, applies migrations idempotently and opens the host server.
- Site `/ru`, `/uk`, admin `/admin` and `/api/health` respond successfully.
- Health reports `ok` for PostgreSQL, Redis and both authenticated storage buckets.
- `pnpm run ci` succeeds: lint/format/catalog checks, strict types, 128 tests and production build.
- Module coverage: 96.87% lines, 100% branches, 95.45% functions, 97.29% statements.
- `pnpm test:e2e`: 14 passing journeys against the built app on mobile and desktop Chromium.
- Browser checks cover exact `greywiese` branding, language attributes, WCAG AA checks, real HTTP 404s, admin login, healthy dependencies, anonymous write denial and private buckets.
- Error and global-error components render in unit tests without leaking internal errors; the literal-JSX fixture fails the actual localization lint rule.
- Compose configuration validates with Docker Compose v2.39.4; image manifests and official MinIO binary checksums were checked.
- Docker is not installed in this workspace and no Docker daemon is available. Runtime verification used isolated host PostgreSQL 16.16, Redis 7 and the pinned MinIO release. Container startup and the under-ten-minute new-machine target remain unverified here.
- GitHub Actions is configured but was not triggered from this session.
- Bare `pnpm ci` is reserved by pnpm; the project script must be invoked as `pnpm run ci`.

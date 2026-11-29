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

# Localization verification — 2026-11-29

- `pnpm db:migrate` applies `20261129_111009_localization` without resetting existing data.
- `pnpm lint`, `pnpm i18n:check` and `pnpm typecheck` pass. The catalog gate compares namespaces, exact keys, source usage, ICU arguments and Slavic plural branches, and checks Ukrainian vocabulary.
- `pnpm test`: 225 passing unit/integration tests, including all nine requested plural inputs in both languages, real PostgreSQL uniqueness/concurrent copy tests, locale action access/rate-limit checks and four font character-map tests. Module line coverage: 95.52%.
- `pnpm build` produces the localized app and Payload admin successfully. Sitemap entries are generated dynamically from published CMS documents; the index is `/sitemap.xml` and locale maps are `/sitemap/ru.xml` and `/sitemap/uk.xml`.
- `pnpm test:e2e`: 25 passing browser journeys across mobile/desktop Chromium; one desktop skip is the mobile-only menu test. The full local run respects Retry-After and completes successfully.
- Browser checks run against the production build. GitHub browser jobs use one isolated dependency environment per mobile/desktop project to keep the actual write limiter enabled. For local runs use `pnpm test:e2e --project=mobile-chromium` and `pnpm test:e2e --project=desktop-chromium`; allow the 60-second write window to expire between rapid complete runs.
- Inspect `/ru`, `/uk`, `/ru/about`, `/uk/privacy`, `/ru/styleguide` and `/uk/styleguide`. All public page titles, descriptions, canonical/hreflang, Open Graph locales and JSON-LD are localized. `/ru/robots.txt` and `/uk/robots.txt` complement global `/robots.txt`.
- At `/admin/collections/pages`, create a Russian document with a unique slug, title and body; publish it. Visit `/ru/pages/{slug}`, then switch to Ukrainian to inspect the original-language fallback label. Add a Ukrainian slug/body, then verify header/footer language links use the sibling slug. The copy action fills empty Ukrainian fields and leaves existing work intact; warning chips show missing locale coverage.
- Language switches preserve query parameters, fragment and scroll. Sign in with the ignored local bootstrap credentials, change language, and sign in to the same account in a second browser context: the bare root reads the current database preference before cookies or Accept-Language. Admin language controls persist the same preference.
- Deliberately excluded: enabling public authentication, shop/plans, forum threads, blog migration, outbound notification delivery and real payments. Their reusable translation, pricing and recipient-language policies are present; disabled product features still return 404.

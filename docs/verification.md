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

# Information architecture verification — 2026-12-03

- The registry contains 48 route templates and 96 concrete Russian/Ukrainian shell URLs. The production crawl checks every enabled sitemap URL, sibling canonical/hreflang, Open Graph locale, JSON-LD language, absence of raw message keys, list next-step blocks and horizontal overflow.
- `pnpm lint` and `pnpm typecheck` pass. `pnpm test` passes all 295 tests in 40 files; module line coverage is 92.39%. Coverage includes ancestor feature flags, the actual sitemap generator, safe redirects, next-step fallbacks, current navigation semantics, settings validation and real Payload access checks.
- `pnpm build` passes and produces the shared dynamic skeleton, existing editorial pages, locale sitemaps, short links and Payload admin. Route validation occurs above the catchall loading boundary; unknown and unpublished paths return actual HTTP 404 in browser tests.
- The desktop Chromium suite passes 18 tests; the mobile-only menu case is intentionally skipped there. Both locales' desktop navigation, accessible controls, sibling-slug switching and the persistent empty player pass. The complete mobile Chromium suite passes all 19 tests. Both projects crawl all 96 shell URLs; total browser results are 37 passed and one intentional desktop skip.
- The settings migration `20261202_223536_site_settings` applies successfully without schema push. Public reads, anonymous/moderator write denial, artist bilingual updates and invalid URL rejection pass real PostgreSQL/Payload integration tests; test updates restore prior settings.
- Privacy aliases redirect once to `/legal/privacy`; both `greywiese.blog` and `www.greywiese.blog` root mappings preserve query parameters. `/go/music` preserves attribution query, unknown/disabled targets return 404, and unsupported POST returns 405. Developer styleguide URLs return 404 in production and are absent from sitemap.
- Read `docs/ia.md` end to end and reviewed the implementation against the acceptance list. Existing `AGENTS.md` edits and the untracked reference download were preserved; no reference assets were copied into the application.
- Runtime verification used a temporary isolated PostgreSQL 18.6 cluster, Redis 8.0.5 and the pinned checksum-verified MinIO release. System PostgreSQL/Redis instances were untouched. Node 22.23.5 and pnpm 10.34.9 were used for all reported checks. PostgreSQL 16/Redis 7 Docker execution and GitHub CI were not run in this workspace; their configured CI/Compose targets remain unchanged.
- Product operations, actual audio playback, fan authentication, uploads, private lessons, payment transactions, outbound analytics and the full blog-content migration are intentionally absent. Dynamic previews contain no private records. Replace preview sitemap entries and remove private utility routes from discovery when their domain modules are implemented.

To inspect locally, start the configured dependencies, run `pnpm db:migrate` and `pnpm dev`, then open `http://localhost:3000/ru`, `http://localhost:3000/uk`, `/ru/fans`, `/uk/music/nezabarom/pisnia`, `/sitemap.xml` and `/admin/globals/site-settings`. Repeat with `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e --project=mobile-chromium` and `pnpm test:e2e --project=desktop-chromium`.

# Visual language and independent portal — 2026-12-03

- The reference supplies palette, type direction and handmade visual details. The public home is an independent music/video/journal/community/events entrance, shared with its styleguide preview; it does not reproduce the source sales funnel. The full course sequence exists only in the requested course sample, with independently written sample copy.
- `pnpm lint`, `pnpm typecheck` and `pnpm design:check` pass. The token gate checks exact extracted values/source evidence, AA palette pairs and hardcoded component styles. Forty paired RU/UK voice examples are documented; actual WOFF2 maps cover both alphabets.
- `pnpm test`: 353 tests pass in 47 files, including real local Payload/PostgreSQL access and validation tests. Module line coverage is 94.24% (statements 92.45%, branches 87.84%, functions 95.61%). Runtime dependencies use the existing isolated local PostgreSQL 18/Redis 8/MinIO setup; the configured PostgreSQL 16/Redis 7 CI targets were not executed here.
- `pnpm test:design --update-snapshots`: all 34 Chromium cases pass across 390 and 1280 px. They cover RU/UK, sixteen sample baselines, width checks at 360/390/768/1280 px, annotation collisions, all four surface contrast scans, keyboard overlays/forms, reduced motion, typed FAQ without layout shift, real scroll edges at 768/1280 px, aliases without duplicate chrome and the public portal home.
- Camera tests use a mock MediaStream and check lazy permission, denial/retry, close, locale unmount and a delayed permission result. No real camera, microphone, recording or upload was used. Automated accessibility checks do not replace manual screen-reader/hardware review.
- Lighthouse 13.7.0 reports accessibility **100/100** for `/styleguide` and `/styleguide?locale=uk` after the independent home update. JSON and HTML reports are in ignored `.local/design-lighthouse-{ru,uk}.report.*`. Run with `pnpm dlx lighthouse@13.7.0 URL --only-categories=accessibility --chrome-flags='--headless --no-sandbox' --output=json --output=html --output-path=.local/design-lighthouse-ru`; select an installed Linux Chrome binary with `CHROME_PATH` when required.
- Component screenshots were reviewed against the read-only reference for palette, light display type, pill shapes, handwritten captions and film/reel details. Layout and copy belong to the portal. Cleared photography, proprietary reference fonts, real releases/prices, purchases, fan uploads, support delivery and blog-content migration are intentionally absent from this visual task.
- The design gate runs in the quality command; the existing desktop browser CI job also runs the design suite against a dev server. GitHub Actions was not triggered from this workspace.

- Final production validation: `pnpm build` passes; `/ru` and `/uk` return HTTP 200, while `/styleguide`, its Ukrainian query and both localized aliases return HTTP 404. `pnpm test:e2e` passes 37 existing portal journeys with one intentional desktop skip of the mobile-only menu case, including all 96 sitemap URLs, authorization, locale persistence and the persistent player. A second screenshot comparison without baseline updates passes all four RU/UK viewport cases.

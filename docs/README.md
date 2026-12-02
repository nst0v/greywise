# Setup and operations

The [root README](../README.md) contains the five-command first start. Prerequisites are Git, nvm and a running Docker daemon with Compose v2. Use the pinned Node in `.nvmrc` and pnpm in `packageManager`; installation uses the committed lockfile. Windows users can run the commands in WSL2 with Docker integration. Allow Docker access to this checkout. `init-env` detects the checkout owner and drops privileges before creating local files.

## Configuration

`docker compose up -d` first runs `scripts/setup-env.mjs` through a pinned Node container. It creates `.env` from the documented `.env.example`, generates random Payload/PostgreSQL/S3 credentials and writes the container-readable credentials under `.local/`. Neither path is committed. `pnpm install` also runs this idempotent setup for tools that install before starting containers. Existing `.env` values are preserved.

`.env.example` groups public URL, PostgreSQL, Redis, Payload, S3, SMTP, Telegram, test payments and Sentry settings. `src/lib/env.ts` is the only runtime reader of environment variables. Zod rejects malformed or incomplete settings at startup with field names rather than secret values. Telegram and YooKassa are optional bundles: configure the complete set when enabling them. The only payment provider is `fake`; no payment requests are sent.

Containers bind to loopback. PostgreSQL is on 5432, Redis on 6379, MinIO API/console on 9000/9001, and Mailpit SMTP/web on 1025/8025. Open [Mailpit](http://localhost:8025) to inspect local mail. MinIO console credentials are the generated `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` in your local `.env`. Both `media` and `private` buckets deny anonymous access; public delivery uses Payload's collection access checks.

MinIO's official container registries no longer permit anonymous pulls of the pinned releases. Compose builds two small Alpine images from official GitHub release binaries instead, validating embedded SHA-256 hashes for both amd64 and arm64. The server and client are AGPL-3.0 software; the Dockerfiles link their licenses and exact source releases. The first start needs network access to Docker Hub, Alpine packages and GitHub downloads.

## Commands

| Command                              | Purpose                                                                        |
| ------------------------------------ | ------------------------------------------------------------------------------ |
| `pnpm dev`                           | Wait for dependencies, apply committed migrations, start host Next dev server  |
| `pnpm build`                         | Build the production app; environment validation runs first                    |
| `pnpm start`                         | Run the previously built production app on port 3000                           |
| `pnpm lint`                          | ESLint with zero warnings and Prettier check                                   |
| `pnpm typecheck`                     | TypeScript strict/noUncheckedIndexedAccess check                               |
| `pnpm test`                          | Vitest and V8 coverage; all four module thresholds are 70%                     |
| `pnpm test:e2e`                      | Playwright against `pnpm start`, mobile and desktop Chromium                   |
| `pnpm db:migrate`                    | Apply committed Payload migrations                                             |
| `pnpm db:fresh`                      | Reset local schema, migrate, run foundation seed                               |
| `pnpm i18n:check`                    | Check catalog usage, ICU parity, Ukrainian vocabulary and generated registries |
| `pnpm run ci`                        | Lint, localization, types, tests and build                                     |
| `pnpm payload migrate:create <name>` | Generate a migration after a schema change                                     |
| `pnpm generate:types`                | Regenerate Payload collection types                                            |
| `pnpm generate:importmap`            | Regenerate Payload admin component imports                                     |

`pnpm test` includes real PostgreSQL integration checks against the migrated and seeded development database, so keep dependencies running after `pnpm db:fresh`. Pure module and tooling tests run in the same suite. For Playwright, first run `pnpm exec playwright install chromium` (or `--with-deps chromium` on a fresh Linux runner) and `pnpm build`. Stop `pnpm dev`; the suite owns the production server and requires healthy PostgreSQL, Redis, storage and applied migrations. Browser reports are in `playwright-report/`, failure traces in `test-results/`, and coverage in `coverage/`.

The deliberately untranslated fixture at `tests/fixtures/hardcoded-jsx.tsx` is excluded from routine lint. `tests/lint.test.ts` loads the actual ESLint configuration, lints that fixture as a source component and proves `i18next/no-literal-string` rejects it; a translated counterpart must pass. Accessible JSX names are checked too.

## Verification

1. Start services and migrate using the root README.
2. Open `/ru` and `/uk`; document language must match the locale.
3. Open `/admin` for staff authentication; use the local-only credentials from `.local/admin-credentials.json`. Public first-user registration is disabled.
4. Open `/api/health`; expect HTTP 200 and `{"status":"ok","checks":{"db":"ok","redis":"ok","storage":"ok"}}` with an `x-request-id` response header.
5. Open `/ru/no-such-route` and `/uk/music/unknown`; expect a localized HTTP 404. Registered empty sections such as `/uk/shop` now resolve; setting their section flag to false hides their routes, menus and sitemap entries.
6. Stop the dev server, run `pnpm run ci`, install Chromium, then run `pnpm test:e2e`.

The unit suite renders error/global-error components without shipping fault-triggering public routes. E2E checks real localized pages, 404s, authentication, anonymous write denial, dependency health, private bucket ACLs and WCAG AA accessibility on mobile/desktop.

## Data and troubleshooting

Keep `.env` and `.local` together. Changing credentials while retaining a PostgreSQL volume does not rotate its existing password. Preserve the original local files or intentionally reset volumes with `docker compose down -v` before generating a new environment. That command permanently removes local PostgreSQL, Redis and MinIO data.

Use `docker compose ps` and `docker compose logs <service>` for failed dependencies. `minio-init` and `init-env` should exit successfully; the four long-running services should be healthy. `docker compose run --rm minio-init` safely repeats bucket creation and anonymous-access denial. A storage health failure checks both configured buckets, so a running MinIO process alone is insufficient.

If a port is occupied, stop the other local project using it or update Compose and `.env` together. `/api/health` returns HTTP 503 when a dependency fails; details go to JSON logs without credentials. The endpoint probes real services and is intentionally unauthenticated/read-only. Do not deploy the development Compose file as a production topology.

## Continuous integration

`.github/workflows/ci.yml` has two independent jobs. Both install with the pinned pnpm/Node versions and pnpm cache, use PostgreSQL 16 and Redis 7 services, create MinIO buckets and start Mailpit. The quality job runs `pnpm run ci`; the browser job builds and runs Playwright against `pnpm start`. Lint warnings, formatting drift, missing catalog keys, type errors, test failures, coverage below 70%, build failures and browser/accessibility failures fail their jobs. Reports are retained for seven days. CI's database password is an isolated test value; no deployment credentials are required.

See [localization](localization.md) for catalogs, sibling slugs, stored preferences and adding a locale.

See [the portal information architecture](ia.md) for all 48 bilingual route slots, navigation, content types and the boundaries between empty shells and future operations. Edit localized announcements, Telegram and footer credit at `/admin/globals/site-settings`; only artist/admin can write these public settings.

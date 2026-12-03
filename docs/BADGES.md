# Rewards and the fan hub

Public routes are `/ru/fans`, `/uk/fans`, `/ru/fans/badges` and `/ru/fans/leaderboard` (both locales are supported). A public fan profile shows its permanent member number, level, city when shared and three pinned badges. Its fan-card download uses `/ru/fans/card/<nickname>`.

Run migrations before starting the application. The catalog migration seeds 17 badges in both languages and keeps artist edits on subsequent seeds. The worker processes source events after their transaction commits; the normal Payload worker runs every minute. Badge refresh runs hourly and settles the previous completed UTC week's Top Commenter award. `courseEnrollments.completedAt` is the artist-controlled course-completion signal.

```sh
pnpm db:migrate
pnpm generate:types
pnpm generate:importmap
pnpm badges:replay fixtures
pnpm test:badges
pnpm typecheck
pnpm lint
pnpm exec playwright test tests/e2e/badge-unlock.spec.ts tests/e2e/badge-admin.spec.ts --project=mobile-chromium --workers=1
```

The prepared replay compares the full result with `fixtures/badges/events.json` and checks a second delivery of the stream. The database suite checks transactional awards, concurrent receipt claims, XP caps, moderation, repeated events, ticket verification and artist-only actions. Browser journeys check one-time/reduced-motion toasts and badge creation/manual award at 390 px.

In `/admin/collections/badges`, create a localized title and description, choose a rarity and configure criteria using the dropdowns. Composite rules require all children. The list's award tool searches nicknames and selects a badge; manual revoke keeps the unique earned record and prevents the automatic engine from restoring it. The same panel contains the admin leaderboard.

In `/admin/collections/ticketCodes`, choose a concert and import a single-column CSV with a `code` header (quoted cells supported), up to 5,000 rows and 1 MiB. The import reports file/existing duplicates. Fans enter the concert ID and code on the badges page. A code is valid once, and a member can verify one ticket per concert after its start. QR links can prefill the same verification form with `?eventId=123&code=YOUR-CODE`.

Reward writes use `/api/badges/{visit,ack,pins,privacy,ticket,ticket-import,manual}`. The authenticated owner state, public catalog/counters and protected admin projections have separate GET actions. Every write is same-origin, rate-limited and validated; clients cannot submit arbitrary XP or reward events. Private users, payment data, ticket hashes and secret descriptions never enter the public DTOs.

For a shared WSL host, run the suite with one worker and `NODE_OPTIONS=--max-old-space-size=768`, and run browser checks separately. Keep service data outside `/tmp`. Production builds and the full repository suite need a separate resource window; they are not prerequisites for keeping the local preview open.

## Verification on 2026-12-04

- Badge suite: 52 passing tests, including all criterion types, PostgreSQL concurrency, caps, replay, revocation, expired-access milestones, unknown/reused tickets and artist authorization.
- Mobile Chromium: both unlock/reduced-motion/pinning and artist create/manual-award journeys passed at 390 px. Local preview uses Turbopack with two native threads; Webpack's development memory watcher interrupted earlier browser runs.
- TypeScript, ESLint, Prettier, locale catalogs and design-token checks pass. The prepared replay matches its expected state and repeated delivery.
- Connected account tests and eight contest regressions pass. The legacy-media contest regression cannot reach local S3 on port 9000 after WSL removed the old temporary runtime. The restored database backup is from 2026-12-03 19:36 Europe/Moscow; that backup contains metadata, not media objects.
- Production build and the full repository suite were deliberately left for a separate resource window at the user's request to avoid overloading WSL.

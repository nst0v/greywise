# Rewards and the fan hub

Public routes are `/ru/fans`, `/uk/fans`, `/ru/fans/badges` and `/ru/fans/leaderboard` (both locales are supported). A public fan profile shows its permanent member number, level, city when shared and three pinned badges. Its fan-card download uses `/ru/fans/card/<nickname>`.

Run migrations before starting the application. The bilingual catalog contains 26 built-in awards. Migration `20261214_111522_fashion_awards` adds six missing codes and their translations. Repeated seeds and rollback preserve artist edits and earned awards. The Payload worker processes source events after commit and runs every minute when enabled. Hourly badge refresh evaluates existing activity and settles the previous completed UTC week's Top Commenter award. `courseEnrollments.completedAt` is the artist-controlled course-completion signal.

The [map medal](../public/icons/awards/large/map-heart.webp) is awarded once when a member saves their first map pin. Editing or removing the pin keeps the medal. The event records participation without location or caption data and gives no extra XP. Migration `20261214_134700_fan_map_medal` also grants the medal to eligible members who already have a pin.

Members earn [Привязан Instagram](../public/icons/awards/large/linked-instagram.webp) and [Привязан Telegram](../public/icons/awards/large/linked-telegram.webp) by saving each private handle in their profile. Instagram also counts at signup. These medals mark a self-reported handle and provide no proof of ownership or login access. Each is awarded once in the profile transaction, grants no XP and remains after clearing the field. The event log contains only the milestone. Migration `20261214_160850_profile_social_awards` covers existing eligible profiles. Displaying a pinned medal never exposes the handle.

Each newly earned award appears in a shared notification. A signed-in member can dismiss it or pin the award to their profile. The server acknowledges one award at a time across tabs. The notice stays for eight seconds and waits while hovered or focused. Reduced motion disables the animation. See the [map and notification checks](fan-map.md).

The four existing level medals represent registration, 100 XP, 500 XP and 2,000 XP. The fashion collection consists of virtual profile awards. All six can be earned without a purchase.

| Award               | Default rule                                                                  |
| ------------------- | ----------------------------------------------------------------------------- |
| Hermès shopping bag | React to five different forum topics, replies or gallery works.               |
| Chanel keyring      | Write three visible replies.                                                  |
| Gucci silk scarf    | Have one fan work approved.                                                   |
| Dior perfume        | Visit on five distinct UTC days. Gaps are fine.                               |
| Hermès Birkin       | Receive ten reactions from other members. Each person counts once per target. |
| За взятие Эрмесовки | Meet both Hermès reaction thresholds in either order.                         |

The medal counts activity directly. Manual grants of the two bags do not grant the medal. After editing a bag's criteria in Payload, edit the corresponding condition on the medal if they should stay in sync.

At `/{locale}/account?tab=badges`, the personal collection includes every active award. Members can pin up to three earned awards. Muted images and progress bars show what remains. Hover, focus or tap an award to read the condition. Secret awards keep their name and condition hidden until earned.

In the first seven days after registration, signed-in members see three task lists in the fan hub. Each list has a separate progress bar. At 960 px and above the cards share a row. On phones members can swipe or use the carousel buttons.

Run the following checks on an isolated local test database with the seeded catalog. The signed-in browser test requires a database named `greywiese_<name>_test` or `greywiese_demo_verify`.

```sh
pnpm db:migrate
pnpm generate:types
pnpm generate:importmap
pnpm badges:replay fixtures
pnpm test:badges
pnpm typecheck
pnpm lint
pnpm build
pnpm exec playwright test tests/e2e/award-collections.spec.ts tests/e2e/badge-unlock.spec.ts tests/e2e/club-tasks.spec.ts --workers=1
pnpm exec playwright test tests/e2e/badge-admin.spec.ts --project=mobile-chromium --workers=1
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

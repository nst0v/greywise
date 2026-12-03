# Community forum

The forum lives at `/ru/community` and `/uk/community`. Categories use `/community/{slug}`, linked and fan threads use `/community/t/{id}-discussion`, and bilingual forum search lives at `/ru/search` and `/uk/search`.

Run with the repository's Node 22.23.5 and pnpm 10.34.9:

```sh
pnpm db:migrate
pnpm db:seed
pnpm test:forum
pnpm typecheck
pnpm lint
pnpm build
pnpm test:e2e tests/e2e/forum.spec.ts --project=mobile-chromium
```

For a manual preview, run `pnpm start` after building, then open `http://localhost:3000/ru/community` or `http://localhost:3000/uk/community` (use the origin configured in `NEXT_PUBLIC_SITE_URL` if different).

The Playwright journey creates reserved `.invalid` identities and removes its fixtures. It uses three users to create a topic, follow it, send nested replies and mentions, upload an image and toggle reactions. It checks rollback after a rejected reaction, a video-linked thread, Russian/Ukrainian search and 360 px layouts.

The Vitest suite checks the guest/fan/VIP/moderator/artist/admin policy matrix, fifteen-minute edits and stored revisions, soft deletion, moderation and private images. The PostgreSQL list test compares actual SQL query counts for small and full pages and checks that cursors do not duplicate rows. Jobs tests verify the exact hot-score formula, idempotence, notification deduplication and visibility changes on source unpublication.

All forum API reads are private and uncached. Write endpoints require a same-origin request, a current account and Zod validation. `ModerationPipeline.check` runs before post writes. MIME/magic-byte validation and sharp re-encoding protect uploads; originals and storage keys never reach clients.

The `forum` flag hides routes and navigation when disabled. `realtime` stays off by default; enabling it activates SSE with a twenty-second polling fallback. Run the application as a long-lived Node process for Payload's scheduled hot-score and notification jobs. Automatic sweeps are disabled in unit/integration tests.

Forum notifications are stored in the user's language in the existing in-app notification collection. This change does not add outbound email/Telegram delivery or the later Prompt 11 moderation service. Regex filters send messages for review until that service can evaluate them safely.

Verified on 2026-12-03:

- All 45 forum tests pass on PostgreSQL 16.16 after fresh migrations, with isolated Redis state. The same domain journeys also pass on the local PostgreSQL 18 runtime.
- The guest/fan/VIP/moderator/artist/admin matrix passes, including attempts to bypass the service through CMS forms.
- The list test asserts equal SQL query counts for small and full twenty-row pages, plus pinned ordering and cursor boundaries.
- Russian morphology, Ukrainian search, hot-score arithmetic and repeated-job idempotence pass.
- Three mobile Playwright journeys pass at 360 px, with axe checks for the list and composer. Two existing RU/UK navigation journeys also pass.
- 535 focused regression checks pass for collection graphs, identity, header/home rendering, public content and moderation. Production build, strict types, lint/catalog checks and the design-token gate pass.

Desktop browser coverage, a deployed proxy's live SSE behavior and production load were not exercised in this task. The realtime flag remains disabled.

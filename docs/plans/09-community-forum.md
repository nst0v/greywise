# Community forum

- Replace community shells with category, thread, search and mobile composer journeys.
- Reuse Payload collections, TanStack Query, brand tokens, auth and private upload validation.
- Add typed forum policies, Zod commands, safe Markdown and a moderation pipeline entry point.
- Enforce category, paid-content and adult visibility on every read and write.
- Paginate threads and replies with validated cursors and stable ordering, without per-row queries.
- Batch author, attachment and reaction hydration; assert constant query count in tests.
- Store revisions, soft deletion placeholders, three-level replies and deeper-reply quotes.
- Support follow, reports, staff moderation and optimistic reactions with rollback.
- Seed seven bilingual categories and auto-create discussions for published content.
- Refresh hot scores every five minutes and after activity; enqueue deduplicated notifications.
- Add PostgreSQL Russian full-text and Ukrainian trigram search with debounced clients.
- Add gated SSE activity signals and twenty-second polling fallback.
- Commit additive Payload migrations and generated types, preserving existing content.
- Test role policies, sanitizer, pagination, ranking, search and three-user forum interactions.
- Verify lint, catalogs, typecheck, forum integration tests, 360 px Playwright and production build.
- Risks: private attachment delivery, publication visibility drift, concurrent counters and merge locking.

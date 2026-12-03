# Rewards, fan identity and the fan hub

- Reuse badges, userBadges, xpEvents, ticketCodes and the existing domain event bus.
- Add a durable badge event ledger and serialized transactional evaluation with Payload Jobs.
- Validate counter, streak, first-N, manual and composite criteria with Zod.
- Deduplicate XP by source, enforce UTC caps and revoke moderated sources and dependent awards.
- Seed a bilingual catalog without overwriting artist edits; use repository-owned SVG artwork.
- Add a prepared replay stream and assert the resulting state after repeated delivery.
- Add ticket verification and bounded CSV import with duplicate reporting and hashed codes.
- Expose same-origin, authenticated, rate-limited badge actions and privacy controls.
- Add a phone-friendly criteria builder, manual award/revoke and leaderboard administration.
- Build rarity groups, progress, one-time unlock toasts and a three-badge reorderable showcase.
- Extend forum author projections and profiles without exposing private users or secret descriptions.
- Replace the fan hub shell with cached counters, existing videos, monthly fan and checklist.
- Render a shareable brand fan card with the permanent existing member number.
- Commit additive migrations, generated types and admin import maps; add no dependencies.
- Verify criteria, idempotency, caps, revocation, replay, ticket reuse and phone journeys.
- Risks: delayed jobs, concurrent rewards, revoked sources, privacy opt-out and stale cached counters.

# 05 — Complete portal data model

1. Extend users and add all identity, media, content, course and community collections.
2. Add money, shop, moderation, notifications and business records with explicit access.
3. Keep existing pages, locale coverage and site-settings data compatible.
4. Reuse shared indexed field builders, enums, localized labels and Zod write validation.
5. Centralize role, owner and current-subscription entitlement policies in src/access.
6. Disable unused REST collection endpoints; keep admin and typed Local API working.
7. Add drafts, versions, scheduled publishing and localized transliterated slugs.
8. Add integer currency amounts, protected counters and transaction-bound SQL helpers.
9. Emit typed collection events through thin hooks; register listeners in one place.
10. Register the whole graph in payload.config.ts and regenerate types/import maps.
11. Generate an additive Payload migration, then add required PostgreSQL search indexes.
12. Add bilingual factories and a local-only demo seed using reserved example identities.
13. Test every collection's access matrix, indexes, validation and bilingual graph writes.
14. Verify fresh migrations, down/up, existing tests and both admin interface languages.
15. Document every collection, relationships and decisions in docs/schema.md and decisions.md.
16. Risks: large migration, existing staff identities, cyclic foreign keys, private files and stale JWTs.
17. Payment processing, signed delivery journeys and product behavior remain subsequent tasks.

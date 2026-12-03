# Public content, protected delivery and legacy migration

- Replace content route shells with bilingual music, video, gallery, event, news, blog and course journeys.
- Reuse brand templates, tokens, shared page blocks and the existing locale route registry.
- Add `src/modules/access` decisions backed by active subscriptions, with one localized VIP lock.
- Keep private file names, storage keys and original URLs in server modules only.
- Serve authorized audio/video/images through authenticated, uncacheable Range-capable routes.
- Mount a Zustand audio queue in the persistent locale root; save position and volume locally.
- Add rate-limited listening counts and authorized community mutations through thin endpoints.
- Render editable Pages home blocks, editorial Lexical blocks and course enrollment gates.
- Cache only anonymous published list data; invalidate content tags from Payload publication hooks.
- Add localized metadata, structured data, RSS, generated OG images and sitemap documents.
- Audit greywiese.blog and build a draft-only, idempotent XML/JSON/sitemap importer with reports.
- Preserve legacy slugs, dates, source IDs, downloaded images and explicit 301 redirect mappings.
- Extend Payload editing with bilingual publication checks, phone previews and custom rich-text blocks.
- Generate additive migrations/types after collection changes; preserve existing local edits.
- Verify gating, migration repeat runs, localized journeys, typecheck, lint and the production build.
- Risks: upstream export/availability and physical mobile lock-screen behavior require explicit evidence.

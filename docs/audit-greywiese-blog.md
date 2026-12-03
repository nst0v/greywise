# greywiese.blog migration audit

Audit date: 2026-12-03. No live crawl or automatic publication was performed.

## Evidence and permitted source

- An HTTPS HEAD request to `https://greywiese.blog/` returned **301** to `https://www.greywiese.blog/`.
- `https://www.greywiese.blog/robots.txt` explicitly groups `Codex`, `ChatGPT-User`, `ChatGPT Agent` and other AI agents under `Disallow: /`. The importer checks this policy, identifies itself as Codex, and refuses live sitemap/page downloads. It does not imitate an allowed link-preview bot.
- The existing local owner-side snapshot `greywiese-reference/index.html`, `content-de7bf7a842195e5cb0f3.js`, `app-09bceaaafa7f1bcae253.js` and `media/` is the available real migration input. It remains untracked; studio code/fonts/assets are not bundled into this change.
- No WordPress WXR or complete JSON post export was supplied. The snapshot is a course landing page; it is not evidence that the site contains no other posts or pages.

## Observed content

| Source                       | Destination                           | Treatment                                                                                                                                                                                                         |
| ---------------------------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/` on apex/www              | `/ru/courses/blog-kotoryy-smog`       | One draft course, title derived from the source; root has no original slug or publication date.                                                                                                                   |
| Literal course content       | Course fields and Lexical description | Hero intent, audience, statistics, outcomes, 12 program entries, three tariffs and six FAQ answers. The 12 entries represent nine main episodes plus 3.1, 3.2 and a bonus; source labels remain intact in titles. |
| Local JPEG/PNG/WebP pictures | `media` relationships                 | Deterministic source-URL names, magic-byte validation and original alt text when available. Photos stay local until the artist publishes the course.                                                              |
| Source prices                | Integer EUR/RUB minor units           | EUR 600/800/1000; RUB 60000/80000/100000. No invented UAH price, exchange rate, VIP discount, seat count or installment contract.                                                                                 |
| Source dates                 | Human-readable course schedule        | 2 November–14 December 2026. Missing publication timestamps and exact lesson times are left unset.                                                                                                                |
| GetCourse widget scripts     | Review note                           | External checkout widgets exist. A script URL is not a checkout page and is not executed or fabricated into `externalCheckoutUrl`.                                                                                |
| `/oferta`, `/politika` links | Pending inventory                     | Linked legal documents are absent from this snapshot. Their text and final redirect targets require the owner's export/review.                                                                                    |

The snapshot shows promotional episode videos and external GetCourse ordering. It contains no protected lesson implementation or proof that paid lessons are hosted at greywiese.blog. The portal's enrollment gate remains necessary for any lessons added later; the importer never grants enrollment from a purchase-widget script.

## Import and publication policy

`--input` accepts normalized JSON or WordPress WXR. `--reference` reads the existing course's literal data using a TypeScript AST and never evaluates legacy JavaScript. `--sitemap` requires robots permission before requesting each sitemap/page. Images can come from an owner's local `--media-dir`; remote images require explicit HTTPS host authorization, public DNS and validated file bytes.

Imported posts/courses/FAQ entries/categories are always Russian drafts. The artist must add genuine Ukrainian fields or explicitly mark a single-language item, enter missing prices and checkout URLs, and publish after review. Unknown markup is archived in editor-only `migrationNotes`, readable child text is retained, and embeds become explicit links for privacy review. Missing/invalid images are reported, leave an incomplete draft, and make the CLI exit nonzero.

Source identities have unique indexes. Reruns update the same records, media and redirect rules. A slug owned by another document or a conflicting redirect is reported instead of overwritten. Redirect keys are host-independent, cover slash variants, and activate only after their target is published. Configure both original host names to forward requests to the portal so those rules can run. Draft-only import and immediately-live redirect targets cannot both be true; publication is the deliberate review boundary.

## Verification

- `pnpm exec vitest run src/modules/migration/migration.test.ts tests/integration/content-migration.test.ts`
- `pnpm exec tsx scripts/import-greywiese.ts --reference greywiese-reference/content-de7bf7a842195e5cb0f3.js --dry-run`
- On a **local database copy**: `pnpm exec tsx scripts/import-greywiese.ts --reference greywiese-reference/content-de7bf7a842195e5cb0f3.js --media-dir greywiese-reference`, then repeat the command.
- Owner export: `pnpm exec tsx scripts/import-greywiese.ts --input /path/to/export.xml --media-dir /path/to/export-assets --dry-run`, then omit `--dry-run` against the copy.
- The final reports are in `docs/migration-report.md`; ignored `.local/migration-*.json`/logs retain machine-readable run evidence. The complete historical blog inventory and published production redirects remain unverified without a full permitted export and artist publication.

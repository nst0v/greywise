# Visual polish — verification

Current task: [plan 19](plans/19-art-direction-polish.md). Evidence below concerns the local presentation dataset, never a deployment or a physical phone.

## Reproduction

Use Node 22.23.5 and pnpm 10.34.9. PostgreSQL, Redis and local storage must be available; preserve the working database. Run expensive checks one at a time under the existing process-tree resource ceiling.

```sh
export NEXT_PUBLIC_SITE_URL=http://localhost:3001 PORT=3001 PAYLOAD_JOBS_AUTORUN=false
pnpm build
# On a reviewed build, create any missing local reference images once.
pnpm test:polish --grep 'eight page types' --update-snapshots=missing
# Inspect the images before comparing another build.
pnpm test:polish
CHROME_PATH=/opt/google/chrome/chrome TMPDIR=/tmp pnpm perf:lighthouse:polish \
  --collect.numberOfRuns=1 \
  '--collect.settings.chromeFlags=--no-sandbox --disable-dev-shm-usage'
pnpm i18n:check
pnpm design:check
```

The browser lane reads published sitemap entries, checks 360/390/768/1280 px in ru/uk under light/dark system preferences, audits axe and compares eight page-type screenshots. Its first light-phone baseline run writes the actual public paths to `docs/reports/polish-pages.json`; the Lighthouse command requires all eight page types in each locale and refuses external/private URLs. The presentation dataset must already exist; the lane never seeds, resets or purges a database.

Screenshots stay in `.local/playwright/polish/`. The usual comparison fails on missing or changed baselines. Keep the same browser version and demo dataset for both builds. After reviewing a change, regenerate the affected reference images explicitly.

```sh
pnpm test:polish --grep 'eight page types' --update-snapshots=changed
```

On this workstation the immutable older preview uses port 3000. Verification owns port 3001 with `NEXT_PUBLIC_SITE_URL=http://localhost:3001 PORT=3001 PAYLOAD_JOBS_AUTORUN=false`. Build and browser must use the same canonical origin and database; move any old Next fetch cache aside when switching database environments. If the optional local preview is running, stop `greywiese-neutral-preview.service` before browser commands; the test lane owns port 3001 and refuses to reuse another server.

## Recorded results before the image-direction correction

- Public production sweep: **61 passed, 31 intentionally skipped, 14.6 minutes**. All eight JSON reports contain zero width/H1/HTTP issues, zero axe violations and zero browser console/page errors. Each Russian sweep covers 98 URLs and each Ukrainian sweep 97, at all four requested widths; there are 3,120 recorded geometry checks across the four browser projects. This covers the explicit public route registry, auth entry screens and current published sitemap, not every private account/admin journey.
- The eight page types have **64 visual baselines**: home, post, course, music, pricing, shop, thread and product × ru/uk × light/dark × 390/1280 px. The viewport sweep also checks 360 and 768 px. Snapshot masks cover only changing dates and badge announcements.
- Welcome/interests persistence, third-visit capability handling, offline fallback, theme-color switching, back-scroll restoration, lazy header search, error frames and the five-stop phone tour passed. Tour traversal took about 3 seconds of automated clicks per locale/theme; that does not measure a spoken presentation. The RU/UK script budgets 1:50 and still needs a presenter rehearsal.
- Focused unit pass: **108 tests in 19 files**, including shared media/heading contracts, homepage query dependencies, scoped course identities, forum posting capability, timezone hydration, PWA and Lighthouse summary validation.

The user redirected the work to neutral placeholders before the final source build/Lighthouse matrix completed. The isolated legacy dev-styleguide failed its 120-second startup deadline under the unchanged resource cap. Its old screenshot examples are removed; the production-page suite owns visual baselines. Earlier failed candidates do not count as acceptance passes.

## Neutral-placeholder correction — 2026-12-05

- Replaced 378 image originals and 125 fan-media objects without resetting the dataset. Every original was checked for a white background, preserved ID/filename and exact byte-size metadata; all 1,830 generated image derivatives were reachable.
- A full local database/storage backup precedes the replacement in `.local/backups/pre-neutral-examples/`. The command is `pnpm demo:placeholders`; it accepts only the existing local database allowlist and reserved demo namespaces. Ordinary uploads are preserved.
- Removed the old abstract clip/generator and the sixteen obsolete styleguide screenshots. The reference snapshot is archived outside the repository at `../greywise-archive/2026-12-05-neutral-placeholders/greywiese-reference`.
- Final standard production build passed with full ESLint and TypeScript; localization/design gates and 97 focused unit cases passed (96 in the main set plus the safety-query regression).
- The interaction run passed 63 cases, including white RU/UK fallbacks, gallery focus and cross-locale course choices. Its 37 conditional skips include desktop copies of phone-only flows and the absent second course checklist. Guest composers now keep private safety queries disabled; authenticated tools retain their existing behavior.
- After that fix and another complete build, all eight baseline groups passed in 1.7 minutes with zero captured browser errors. All 64 screenshots were refreshed from the running production server. The home checks also cover four widths and axe. The complete earlier public crawl is retained separately above; it was not repeated for this image-only correction.
- Reproduce the final visual check with the origin variables above and `pnpm test:polish --grep 'eight page types'`. A deliberate complete refresh uses `--update-snapshots=all`. The long Lighthouse matrix was not resumed; its Performance acceptance remains open.

## Deliberate limits

- Confirmed migrated posts/courses are absent; see [editorial-polish.md](editorial-polish.md). Three synthetic article reads cannot satisfy the real-migration comparison.
- Artist photographs and individual voice samples remain unavailable. Neutral labeled placeholders stand in for photographs. Optional warm photo grading was omitted.
- Welcome appears on the first home visit; article/auth deep links remain uninterrupted. A new install-count visit means a document load after at least 30 minutes of inactivity. Install UI appears only after a real browser install capability event.
- The tour is explicitly enabled by `demoTour` and `?tour=1`. It never authenticates the visitor or bypasses the protected admin login. Spoken script duration remains a presenter rehearsal; browser completion time is measured independently.
- Offline mode contains only a localized reconnect screen. Successful pages, private APIs, orders, signed URLs and media are never cached by the service worker. Bump its cache version when changing offline copy/tokens.
- Print treatment removes navigation, transient overlays and controls, preserves order line items/totals and avoids splitting document blocks. Carrier services, checkout enablement and ticket issuance policies are unchanged.
- No production deployment, external messages, real payments, physical-device installation or live read-aloud editorial review is implied.

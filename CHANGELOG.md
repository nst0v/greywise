# Changelog

## 2026-12-05 — Neutral example images

- Replace the rejected demo artwork with white images labeled «пример карточки» and a localized missing-image fallback.
- Update 378 existing example images and 125 fan-media objects in place, preserving IDs and relationships; verify all originals and 1,830 derivatives.
- Replace the abstract demo video with a still white clip; remove the procedural shapes and obsolete styleguide screenshot examples.
- Keep production-page visual baselines as the shared visual regression suite.
- Archive the untracked reference snapshot at `../greywise-archive/2026-12-05-neutral-placeholders/greywiese-reference`.

## 2026-12-04 — Visual and presentation polish

- Add a system dark palette while retaining paper, peach, olive and ink compositions.
- Balance localized headings, refine editorial line length and rhythm, and simplify the mobile header.
- Preserve CMS focal points, alternative text and BlurHash across cards, reels and film frames.
- Correct list heading levels, prioritize the first hero image and retain image frames when a photo fails.
- Restore gallery keyboard focus after closing or failing media; keep course choices through locale changes using scoped CMS row IDs.
- Remove reel drift and header blur; improve focus, active states, safe areas and printable order content.
- Replace stale interface promises and Ukrainian calques; document shared terminology in `docs/glossary.md`.
- Add custom icons, localized install manifests, page-type social images and a public-only offline fallback.
- Add first-home-visit interests, a first-post hint and a dismissible install suggestion after three visits.
- Add an optional five-stop artist tour at `/ru?tour=1` and `/uk?tour=1`, including keyboard dismissal and browser history.
- Gate badge and notification clients on authenticated viewers to avoid anonymous private polling.
- Stream the CMS homepage opening before secondary reads, load header search on demand and remove unnecessary public critical client hints.
- Fix localized legacy page population, missing category links and forum timezone hydration; make long read-only Jobs errors readable on a phone.
- Add production visual, axe, viewport, onboarding, offline and navigation checks, and stricter Lighthouse category targets.

Verification evidence and unresolved acceptance items: [docs/visual-polish.md](docs/visual-polish.md).
The 100-point QA checklist is [docs/qa-checklist.md](docs/qa-checklist.md); presentation text is [docs/demo-script.md](docs/demo-script.md).

Genuine migrated posts and cleared artist photography are absent from this dataset; synthetic examples do not establish editorial migration acceptance. Payments remain in TEST mode and merch checkout remains disabled.

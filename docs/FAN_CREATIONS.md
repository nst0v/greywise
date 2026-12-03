# Fan creations

Requires the existing PostgreSQL, Redis, SMTP and private S3 services, Node 22.23.5 and pnpm 10.34.9.

## Run and verify

```sh
pnpm db:migrate
pnpm generate:types
pnpm test:uploads
pnpm lint
pnpm typecheck
pnpm build
pnpm exec playwright test tests/e2e/fan-cam.spec.ts tests/e2e/fan-uploads.spec.ts --project=mobile-chromium
```

Playwright starts the production app. Set `FFMPEG_PATH`, `FFPROBE_PATH` and, for HEIC, `HEIF_CONVERT_PATH` to installed binaries before launching the app and its workers. Defaults are the corresponding executable names on PATH. HEIC requires libheif tools with an HEVC decoder: on Ubuntu the runtime packages are `libheif-examples`, `libheif-plugin-libde265` and `libde265-0`. The x265 encoder is needed only to generate synthetic test fixtures. The native video test skips when FFmpeg is unavailable; it must pass in the worker deployment image.

Allow the application's exact origin to PUT to the private bucket and read the ETag response header. Keep the bucket private. The application serves approved bytes through signed, permission-checked endpoints; it does not redirect to public objects. Do not expose the MinIO administration port publicly.

Open `/ru/fans/gallery` or `/uk/fans/gallery`, choose an image or a video, describe it and confirm the rights notice. `/ru/fans/mine` shows processing and moderation status. A moderator reviews the FanUploads collection at `/admin/collections/fanUploads` and approves only successfully processed files; a rejection needs a reason. The same operation is available to staff through `POST /api/fans/moderate` with `{id,status,reason?}`. Ordinary users cannot approve anything.

Create and publish a contest in `/admin/collections/contests`. Move it from draft to submissions, then voting, then closed. The submission and voting timestamps remain authoritative even if an administrator switches a state early. Select the winning upload and optionally add an artist comment. FanOfMonth records are managed in `/admin/collections/fanOfMonth`.

The uploads browser journey creates reserved `.invalid` accounts and a local contest, uploads a GPS JPEG over two storage parts under network throttling, pauses/resumes, processes a real short MP4, verifies pending privacy, approves both, changes a qualifying member's vote and revokes an already-issued file URL by rejecting its upload. Its helper cleans up only its own records. The Cam journey checks both languages, denial, local recording, preview, retake and opening the ordinary form.

## Operational limits

The VirusScanner hook defaults to unavailable; connect the hosting scanner in `src/modules/fan-uploads/scanner.ts` before relying on trusted-file automatic approval. Manual review remains available. Notification jobs create recipient-language in-app records; email/Telegram fan notifications use the portal's later outbound notification delivery work.

The city catalog is intentionally finite; it can be extended with bilingual names and city centroids without collecting a precise fan location. On memory-constrained shared build hosts, use `NODE_OPTIONS=--max-old-space-size=1536 pnpm build`.

## Verified on 2026-12-04

- Uploads suite: 39 passing tests with native FFmpeg/FFprobe enabled, including real S3 multipart PUT/resume, signed byte limits, EXIF/GPS removal, rejected URL revocation, duplicate detection, quotas, trusted authors, voting and late winner awards.
- Playwright: 8/8 passing on mobile and desktop Chromium. Both locale permission fallbacks pass axe and the 390 px overflow check. Recording/preview/retake remain local until confirmation; the real upload journey exercises throttling, resumption, processing, moderation, pending detail visibility and changing a qualifying vote. Fixture cleanup completes.
- Connected regressions: all 45 forum tests and all 5 account tests pass. Account exports include processed private fan originals and exclude deleted files and raw quarantine bytes. A local Mailpit instance provides the existing SMTP development dependency without external delivery.
- Schema, route, account-policy and shared field-validation checks: 547 passing tests. Lint, catalog validation, design checks, typecheck and production build pass.
- All 19 migrations pass fresh up/down/up against a disposable local database. Rolling back the duration migration deliberately refuses fractional recordings instead of rounding existing data.
- A generated HEIC with EXIF and GPS was decoded with real libheif HEVC plugins: the sanitized master and all six derivatives contain neither EXIF nor XMP. An actual Chromium MediaRecorder WebM without declared duration also transcodes successfully, with bounded packet inspection.

Physical iOS Safari and Android Chrome acceptance remains unchecked. Chromium emulation and fake camera devices do not establish physical-device behavior.

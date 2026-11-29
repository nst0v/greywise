# Decisions

## 2026-11-29 — Foundation

- Use the official `payloadcms/payload` v3.94.2 blank template as the source scaffold; retain its App Router integration while removing demo UI. Pin every Payload package to the same release and use a supported, patched Next 15 release.
- Keep the single application at the workspace root (`packages: ['.']`) so all architecture paths remain `src/...` as requested.
- Add only infrastructure dependencies required by this prompt: pino for JSON logs, ioredis for Redis, the AWS S3 client for health checks, Payload Nodemailer for SMTP, next-themes for the theme provider, and development/lint/accessibility tooling. Domain-specific libraries will be installed when used.
- Use a minimal staff-only auth collection now because Payload requires it for `/admin`. It grants only admin, artist and moderator access. Prompt 4 will extend identity; no fan accounts, sample people or seeded credentials are created.
- Both MinIO buckets deny anonymous access. Public media is delivered through Payload access control; private delivery will use signed URLs when that feature is implemented.
- Payments remain `fake` only. External integrations are optional in development, validated when configured, and have no business implementation.
- All product feature flags start disabled. This foundation provides locale-aware shells only; Prompt 2 and Prompt 3 will extend localization and the design system.

# 01 — Reproducible foundation

1. Start from the official Payload 3 blank template; keep Next 15 and PostgreSQL.
2. Pin Node 22 and pnpm; use one workspace package rooted here to preserve `src/` paths.
3. Add strict TypeScript, ESLint, formatting, hooks, Vitest and Playwright.
4. Provision PostgreSQL 16, Redis 7, private-by-default MinIO buckets and Mailpit.
5. Validate sectioned environment configuration centrally before server startup.
6. Add infrastructure clients, structured request logs and dependency health checks.
7. Add only bootstrap admin authentication and upload infrastructure collections.
8. Configure Payload localization, S3, sharp, Jobs and committed migrations.
9. Build Russian/Ukrainian application shells with locale-aware document language.
10. Add query/theme providers and disabled typed feature flags; add no product routes.
11. Test environment parsing, access policies, health, feature flags and JSX literal linting.
12. Test built-site, admin, fallback screens, storage permissions and accessibility.
13. Add two CI jobs with real dependency services and warning-free quality checks.
14. Document five-command setup, module boundaries and operational decisions.
15. Risks: Payload/Next compatibility, safe first-admin bootstrap, Docker availability,
    build-time environment validation and separating public delivery from bucket ACLs.

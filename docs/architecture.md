# Architecture

This workspace has one application at its root. It uses the official Payload blank-template App Router integration, PostgreSQL via the Payload adapter, and one embedded admin at `/admin`. The public site has separate locale-aware layouts; Payload owns its own root layout and APIs.

## Module map

| Path                                         | Responsibility                                                                  |
| -------------------------------------------- | ------------------------------------------------------------------------------- |
| `src/app/[locale]/(site)`                    | Public React Server Component routes and thin shells                            |
| `src/app/[locale]/layout.tsx`                | Locale validation, document language and public providers                       |
| `src/app/(payload)/admin`                    | Payload staff admin entry point and generated import map                        |
| `src/app/(payload)/api`                      | Payload-owned REST/GraphQL integration                                          |
| `src/app/api/health`                         | Thin read-only dependency health endpoint                                       |
| `src/collections`                            | Staff authentication and media infrastructure; access, hooks, localized labels  |
| `src/globals`                                | Reserved for future localized CMS singletons                                    |
| `src/modules`                                | Plain TypeScript policies/services and typed results; no React                  |
| `src/lib`                                    | Validated environment, Payload/Redis/S3 clients, health probes and JSON logging |
| `src/config/features.ts`                     | Typed default-disabled flags and `isEnabled()`                                  |
| `src/components/ui`                          | Shared accessible presentation primitives and loading shells                    |
| `src/components/features`                    | Reserved for future domain UI                                                   |
| `src/i18n`, `src/messages`, `messages/admin` | next-intl routing/request setup and Russian/Ukrainian catalogs                  |
| `src/styles/tokens.css`                      | Minimal shared design tokens; expanded in Prompt 3                              |
| `src/migrations`                             | Committed Payload PostgreSQL migrations                                         |
| `scripts`                                    | Environment bootstrap, dev preflight, database reset and localization checks    |
| `tests`                                      | Module/tooling tests, fixtures, axe helper and production-browser journeys      |

## Boundaries

Routes and server actions parse with Zod, authorize and call a module. Expected failures use typed results. User-scoped Payload Local API calls always pass `overrideAccess: false`. Collection access denies writes by default, staff roles gate the admin, and media upload validation rejects SVGs and mismatched file signatures. Do not add business logic in React components.

Only `src/lib/env.ts` reads environment variables. Infrastructure modules are marked `server-only`; client providers receive only public configuration. Request logs use pino JSON and bounded request ids. `/api/health` runs database, Redis and authenticated S3 bucket probes and returns no connection details. All money will use integer minor units and ISO currencies; persisted times are UTC.

Product flags all start false. Menus must use the same flag accessor as server route guards; disabled routes return 404. This foundation has no product navigation or domain endpoints. No content, uploads, courses, commerce or community features are implemented.

## State and side effects

React Server Components are the default. Client leaves host TanStack Query and theme providers; no data fetching runs in effects. Payload Jobs has a scheduled runner for the long-running Next process, with no business tasks yet. Later side effects will use typed domain events and queued jobs. Redis backs atomic write limits and dependency readiness; caching is reserved for later modules.

Both S3 buckets have anonymous access disabled. Payload mediates publicly readable media. Protected media is reserved for short-lived signed delivery when its feature arrives. PostgreSQL schema changes go through committed migrations; the adapter never pushes schemas automatically. Development preflight applies migrations idempotently, and destructive reset is restricted to local development.

## Validation

TypeScript is strict with indexed access checking. ESLint combines Next, strict TypeScript, accessibility, import ordering and JSX translation checks. `pnpm lint` has zero-warning tolerance and checks Prettier. Unit coverage gates modules at 70%; browser tests run against a production build with actual dependencies. Every future prompt adds its plan to `docs/plans/` and records new dependencies or architectural choices in `docs/decisions.md`.

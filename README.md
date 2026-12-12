# greywiese Fan Portal

The Russian and Ukrainian portal and Payload admin share one Next.js application. Both use the same local PostgreSQL database and MinIO storage.

## Local development with Docker

From a checkout with Docker Desktop (or Docker Engine + Compose v2), Git and [nvm](https://github.com/nvm-sh/nvm), run

```sh
nvm install && corepack enable && corepack prepare pnpm@10.34.9 --activate
docker compose up -d
pnpm install --frozen-lockfile
pnpm dev
```

The first container creates an ignored `.env` with random local credentials. Docker runs the dependencies. On the host, `pnpm dev` waits for services, applies committed migrations and seeds missing baseline data. To resume, run `docker compose up -d` and `pnpm dev`. Keep `.env`, `.local/` and the Docker volumes together.

## Checking the portal

- Check [service health](http://localhost:3000/api/health), then open [Russian](http://localhost:3000/ru) or [Ukrainian](http://localhost:3000/uk). Use the exact origin in `NEXT_PUBLIC_SITE_URL` for logins and edits.
- Open [Payload](http://localhost:3000/admin/login) with the email and random password in `.local/admin-credentials.json`. The seed creates them only when there are no users. On first login, add the displayed key to your authenticator, enter the six-digit code and save the recovery codes.
- For an optional populated preview on a **new disposable local database**, stop Next after the first seed, run `pnpm demo:reset` once and restart. This replaces demo records and files. [Fan login](http://localhost:3000/ru/auth/login) uses the `fan-ru` or `fan-uk` entry in `.local/demo-credentials.json`. Use a separate browser profile to check the guest and staff views side by side.
- For a compiled preview, stop development, run `pnpm build`, then `pnpm start -H 127.0.0.1 -p 3000`. Reuse the build with the same origin. Rebuild after source changes.

**Data loss warning.** `pnpm db:fresh` destroys the local database schema. Neither reset command is needed to start or restart the portal.

Use `pnpm run ci` (`ci` is a reserved pnpm command) for lint, formatting, localization, strict types, unit coverage and a production build. Run `pnpm exec playwright install chromium`, then `pnpm test:e2e` to test the built application. Stop the dev server before building or testing the built app; both use port 3000 and `.next`.

See [the setup and operations guide](docs/README.md), [architecture](docs/architecture.md), [decisions](docs/decisions.md) and [the foundation plan](docs/plans/01-foundation.md) and [verification evidence](docs/verification.md).

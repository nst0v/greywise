# greywiese Fan Portal

A reproducible Next.js 15 / Payload 3 foundation. Public shells are available in Russian and Ukrainian; the portal route registry exposes empty product sections. Product operations remain unimplemented. See [the information architecture](docs/ia.md) for all 48 bilingual route slots.

From a checkout, with Docker Desktop (or Docker Engine + Compose v2), Git and [nvm](https://github.com/nvm-sh/nvm) installed, run these five commands:

```sh
nvm install && corepack enable && corepack prepare pnpm@10.34.9 --activate
docker compose up -d
pnpm install
pnpm db:fresh
pnpm dev
```

Open [the site](http://localhost:3000), [Payload admin](http://localhost:3000/admin) and [dependency health](http://localhost:3000/api/health). The first container creates an untracked `.env` with random local credentials. No manual environment editing or credential copying is needed. The Next dev server runs on the host; Docker runs only dependencies. On later starts, `docker compose up -d && pnpm install && pnpm dev` applies committed migrations automatically.

`pnpm db:fresh` destroys and recreates this application's local database schema, applies committed migrations and seeds a local-only admin with a random password. Read its login from the ignored `.local/admin-credentials.json`; no default password is committed. Reset rejects non-local database hosts and production mode. Do not point development configuration at shared data.

Use `pnpm run ci` (`ci` is a reserved pnpm command) for lint, formatting, localization, strict types, unit coverage and a production build. Run `pnpm exec playwright install chromium`, then `pnpm test:e2e` to test the built application. Stop the dev server before building or testing the built app; both use port 3000 and `.next`.

See [the setup and operations guide](docs/README.md), [architecture](docs/architecture.md), [decisions](docs/decisions.md) and [the foundation plan](docs/plans/01-foundation.md) and [verification evidence](docs/verification.md).

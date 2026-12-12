# 21 — Local portal and admin preview

- Inspect the checkout, listening ports and existing services before setup.
- Use the pinned Node and pnpm versions with the frozen lockfile.
- Keep credentials in ignored local files and use a separate loopback database.
- Start PostgreSQL, Redis, MinIO and Mailpit without disturbing other applications.
- Verify the private buckets and the TEST payment settings.
- Apply committed migrations and seed the local administrator without resetting data.
- Populate demo collections only on a new, empty presentation instance.
- Serve a compiled build on the configured localhost origin with a repeatable restart.
- Check health, both public locales and access to protected Payload routes.
- Exercise the staff login flow without enrolling the owner's authenticator.
- Document commands, credential locations, limitations and verification results.
- Risks include port collisions, missing Docker integration, cold starts and memory use.

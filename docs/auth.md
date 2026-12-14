# Fan authentication and account operations

The portal uses Payload users/auth, PostgreSQL, Redis and private S3 storage. Use Node 22.23.5+ within Node 22 and pnpm 10.34.9. Configuration is validated by `src/lib/env.ts`; keep credentials in the ignored `.env` or the hosting secret store.

## Local setup and verification

Run the existing infrastructure and apply the committed migrations before starting the application:

```sh
docker compose up -d postgres redis minio minio-init mailpit
pnpm generate:types
pnpm generate:importmap
pnpm db:migrate
pnpm dev
```

Local mail uses `SMTP_HOST=127.0.0.1`, `SMTP_PORT=1025`, with an empty SMTP username/password. Read verification, reset and export messages at <http://127.0.0.1:8025>. Use the `NEXT_PUBLIC_SITE_URL` origin for browser requests and provider callbacks. Production SMTP needs the deployment's own sender and credentials.

## Registration by email

Open [Russian registration](http://localhost:3000/ru/auth/register) or [Ukrainian registration](http://localhost:3000/uk/auth/register). Use a new address ending in `.invalid` with local Mailpit. Keep this tab open. Copy the six digits from the matching message into the registration form. On success, sign in with the password you just chose. Changing an address or reloading the page starts the form again.

- `POST /api/auth/register` checks the password and emails a six-digit code. It does not create a user. The response is the same for new and existing addresses.
- `POST /api/auth/confirm-registration` requires the same email and password plus a six-character numeric `code`. Redis stores a keyed digest for 10 minutes and atomically consumes it on success or after five incorrect attempts. The general credential limits also apply. A replacement can be requested once per minute. A successful resend replaces the previous code.
- A correct code creates one verified fan. A registered address keeps the original password and login methods. Legacy verification links, linking an email to an existing account and password resets still have their own flows.

Use the [REG.RU setup prompt](reg-ru-registration.md) when deploying. The SMTP settings also control other Payload mail. Do not copy the development outbox or pending demo jobs to production. Check receipt separately from SMTP acceptance. The health endpoint does not test inbox delivery.

For a schema change, generate and review a migration with `pnpm payload migrate:create auth_schema_change`, then run `pnpm db:migrate` and regenerate types. Do not use schema push on deployed databases.

```sh
pnpm test:auth --maxWorkers=1
pnpm typecheck
pnpm lint
pnpm build
pnpm exec playwright test tests/e2e/auth.spec.ts --project=mobile-chromium
pnpm exec playwright test tests/e2e/auth.spec.ts --project=desktop-chromium
```

Playwright starts the production app itself; stop a manually running server on the same origin first. The journey uses local Mailpit, PostgreSQL, Redis and S3. Redis limits remain enabled, so repeated journeys can require the one-minute window to expire. `pnpm db:fresh` resets a local development database and must not be used to prepare a database whose contents should be retained.

## User routes

Replace `{locale}` with `ru` or `uk`; Russian is the default locale.

| Route                                        | Purpose                                                                  |
| -------------------------------------------- | ------------------------------------------------------------------------ |
| `/{locale}/auth/register`                    | Request a code and confirm a new fan registration                        |
| `/{locale}/auth/login`                       | Email, Telegram and enabled VK sign-in                                   |
| `/{locale}/auth/verify?token=…`              | Verify a legacy email link or a pending email login method               |
| `/{locale}/auth/forgot`                      | Request a password reset without exposing account existence              |
| `/{locale}/auth/reset?token=…`               | Set a new password from the email link                                   |
| `/{locale}/onboarding`                       | Nickname/avatar, preferences, interests and required consents            |
| `/{locale}/account`                          | Private profile, notifications, providers, sessions, export and deletion |
| `/{locale}/fans/{nickname}`                  | Curated public profile, subject to privacy settings                      |
| `/{locale}/legal/privacy`, `/{locale}/rules` | Current consent documents                                                |

## Account navigation

The private account layout keeps the settings menu and profile drafts mounted across `/account`, `/account/notifications`, `/account/safety`, `/account/courses` and `/account/billing`. At 864 px and above the menu stays on the left. On smaller screens the back button returns focus to the selected menu item. The [safety panel](reports/account-67/safety-1440.png) includes reports, appeals, blocked members and muted topics. The separate `/account/safety/appeal` route accepts an appeal token without a login session.

## Telegram

Set `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` without `@`, and an independently generated `TELEGRAM_WEBHOOK_SECRET` together. The webhook secret accepts 32–256 letters, digits, underscores or hyphens; do not reuse the bot token. Leave all three blank to hide Telegram sign-in.

Use BotFather's `/setdomain` to associate the deployed HTTPS domain with the bot's legacy login widget. Register the bot webhook with Telegram for `https://YOUR_ORIGIN/api/auth/telegram-webhook`, supplying the same `TELEGRAM_WEBHOOK_SECRET` as Telegram's `secret_token`. The endpoint requires `X-Telegram-Bot-Api-Secret-Token`; never put either secret in a frontend setting or callback URL. The deployment must permit Telegram to reach this HTTPS endpoint.

The widget posts signed data to `/api/auth/telegram`. Verification follows [Telegram's legacy widget algorithm](https://core.telegram.org/widgets/login-legacy): sorted `key=value` lines excluding `hash`, SHA256 of the bot token as the HMAC-SHA256 key, timing-safe comparison, a five-minute timestamp window and a ten-minute Redis replay reservation.

The phone fallback creates a five-minute browser-bound challenge through `/api/auth/telegram-start`, opens the bot's deep link, and asks the fan to confirm inside Telegram. `/api/auth/telegram-poll` completes only after confirmation by the matching Telegram sender and possession of the original httpOnly browser cookie. Polling has its own budget and does not consume email login attempts. Keep the configured popup-compatible COOP header on auth/account pages.

## Optional VK ID

`authVk` in `src/config/features.ts` defaults to `false`; disabled endpoints return 404. To enable it, configure `VK_CLIENT_ID` and `VK_REDIRECT_URI` together and register that exact callback URL in VK ID. For this application the callback is `https://YOUR_ORIGIN/api/auth/vk/callback`; start at `/api/auth/vk/start?locale=ru`. Account linking adds `link=1`.

The custom flow uses the [official VK ID exchange](https://github.com/VKCOM/vkid-web-sdk/blob/master/src/auth/auth.ts), PKCE, one-time Redis state and an httpOnly browser state cookie. Provider email claims never merge accounts. Linking requires a signed-in user and explicit intent; a provider already owned by another user cannot be claimed. Removing the last login method is rejected. Adding email to a provider account requires password validation and a fresh email proof before enabling that method.

## Sessions, access and trusted operations

Portal mutations validate Zod input and same-origin requests. Email and IP credential limits are five attempts per minute in Redis; Payload also locks login after five failures for ten minutes. Proxy headers are trusted only when `TRUST_PROXY_HEADERS=true` behind an edge that overwrites them. Redis failures deny authentication writes. Password registration/change/reset requires at least ten characters and a successful [HIBP k-anonymity check](https://haveibeenpwned.com/API/v3#PwnedPasswords); only the first five SHA1 characters leave the server. An unavailable breach service returns a retryable failure.

Cookies contain Payload-signed JWTs and are httpOnly, SameSite=Lax, and Secure on HTTPS deployments. Ordinary portal sessions last one hour and use a browser-session cookie; “remember me” permits 30 days. Login rotates the device session. Payload's JWT strategy also checks the current user's `sessionVersion`, blocked/deleted state and built-in session membership. Password changes and “log out other devices” invalidate older sessions. Sensitive actions are recorded in the admin-only `authAuditLogs` collection.

Use `requireUser(headers)`, `requireRole(headers, roles)` or `requireEntitlement(headers, minimum)` in protected server entry points. Run user operations with `overrideAccess: false`; trusted identity transitions are the narrow server-controlled exception. Roles are `fan`, `vip`, `moderator`, `artist`, `admin`. VIP membership is synchronized by subscription events and expiry jobs, and paid access still requires a current active subscription to an active plan. Staff permissions follow the role matrix; a role string alone does not create an entitlement.

`authInternal`, `subscriptionEvent`, `authPasswordReset` and `skipPasswordBreachCheck` are trusted Local API request contexts used by specific domain operations or test/seed fixtures. Never derive them from request JSON, query strings, cookies or provider claims. Public registration always creates a fan; ordinary admin user edits cannot assign/remove VIP directly. Native reset-password writes use the portal reset flow so password policy and session invalidation cannot be bypassed.

## Consent, deletion and export

Age thresholds live in `src/config/portal.ts`: `minAge=16`, `adultAge=18`. Onboarding is once per account; optional steps can be skipped, while age confirmation and both versioned consents are required. Adult-marked content remains hidden without `adultConfirmedAt`. Exact legal text belongs to localized Pages records `personal-data-consent` and `community-rules`; onboarding records their current document versions and timestamps. Seeded wording has `lawyerReviewRequired=true` and requires lawyer review before production use.

Deletion immediately hides the account and revokes sessions. `account-anonymize` is queued for 30 days later; a successful login during that grace period reactivates the account. The job checks the exact deletion timestamp again before anonymizing, so an obsolete queued request cannot remove a reactivated account. It reassigns retained posts/uploads to the Deleted fan placeholder, wipes identity fields and retains required payment records.

Export requires a verified email login method. `account-export` builds a JSON/media ZIP in the private bucket and emails a signed `/api/account/export-download` link valid for 24 hours. `account-export-cleanup` removes the archive after that period. Keep the private bucket inaccessible to anonymous storage requests.

The default Payload jobs runner ticks every minute. Use a continuously running Node host or an explicitly operated worker; request-only/serverless hosting does not guarantee deletion, export, cleanup or subscription expiry execution. Monitor failed jobs and SMTP/S3 availability in addition to the health endpoint.

## Verification limits

Automated tests cover signed Telegram payloads, tampering, expiry, replay, browser-bound bot confirmation, email verification/onboarding, sessions, roles, password reset, deletion/reactivation, anonymization and private export. Provider integration tests use test-only Telegram credentials and mock outbound bot calls; they do not prove real BotFather/VK application setup. Live provider sign-in requires deployment credentials. Browser journeys check axe accessibility; Lighthouse scores and the measured onboarding time must be reported from the actual tested build separately.

## Verified build — 2026-12-03

[Recorded results](auth-verification.json): 1,207 Vitest checks passed with coverage gates, including the five-role matrix. The focused auth/account suite passed 73 checks on PostgreSQL 16.16. Fresh migrations, full rollback and reapplication passed on an isolated PostgreSQL 16 database. Production build, typecheck, lint, catalogs and design-token checks passed.

The mobile/desktop Playwright run passed all 22 journeys and routing checks. Automated email registration, verification, onboarding and return home took 3.031 s on mobile and 3.151 s on desktop with local Mailpit. Human reading time and external mail delivery are additional. Lighthouse accessibility scored 100/100 on login, register, forgot, reset and verify pages in both languages; the individual reports stay in `.local/`.

The pinned Payload 3.94.2 login operation writes its whole user snapshot when adding a session. The portal calls Payload's built-in credential/verification/lockout operation with a cloned session setting and then creates the stored session under a user row lock. Native login/refresh/logout endpoints use the same narrow session writes. A regression interrupts login with session revocation and verifies that the version cannot move backward. Use `authenticatePassword` and the session helpers for new login callers rather than bypassing this boundary.

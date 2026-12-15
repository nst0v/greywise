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

The sign-in, registration and password forms keep submit buttons disabled until the browser has attached local validation. They also use POST so credentials stay out of URLs.

1. Open [Russian registration](http://localhost:3000/ru/auth/register) or [Ukrainian registration](http://localhost:3000/uk/auth/register). Use a fresh `.invalid` address, a unique nickname (3–24 letters, numbers, dots or underscores) and a valid birth date for someone aged 16 or older. Enter the same password twice (10–128 characters). Instagram and gender are optional.
2. Check that empty fields and incomplete dates show inline messages when submitted. Select day, month and year. February 29 is available in 2000 and disabled in 2001. Read and accept each notice separately. Request a code and keep the tab open. Enter the six digits from [Mailpit](http://127.0.0.1:8025), including any leading zeroes. A wrong code must leave the browser signed out. A valid code opens `/{locale}/account` with a one-hour session.
3. Check the saved fields at `/{locale}/account?tab=profile`. If you entered an Instagram handle, look for the active Instagram icon and the earned medal beside the saved handle. Without a handle both should be inactive or absent. A new profile is private. In a separate signed-out browser, `/{locale}/fans/{nickname}` should return 404. Sign out in the original tab, revisit the account URL and verify it redirects to login. Sign back in and check the same profile.

`POST /api/auth/register` checks the nickname, age, terms and password before emailing a code. The response is the same for new and existing addresses. `POST /api/auth/confirm-registration` takes the same fields plus a six-digit string `code`. Redis keeps a keyed digest binding the code to the credentials, locale, profile and both notice versions. Editing the form requires a fresh code. A resend is available once per address every 60 seconds and replaces the previous code only after SMTP accepts the message.

Redis consumes the code atomically on success or after five wrong guesses. It expires after 10 minutes. Confirmation rechecks nickname availability and terms before creating a verified fan and issuing the session. A valid code for an existing address returns `409 alreadyRegistered` and leaves the account and credentials unchanged.

Use the [REG.RU deployment and mail guide](reg-ru-registration.md) when deploying. The SMTP settings also control other Payload mail. Do not copy the development outbox or pending demo jobs to production. Check receipt separately from SMTP acceptance. The health endpoint does not test inbox delivery.

For a schema change, generate and review a migration with `pnpm payload migrate:create auth_schema_change`, then run `pnpm db:migrate` and regenerate types. Do not use schema push on deployed databases.

For the onboarding tests, use a disposable, seeded local `greywiese_demo_verify` database with test payments and the fake provider. Run `pnpm test:prepare` there to create the synthetic consent documents. Registration also supports the short notices when a document is still in draft.

```sh
pnpm test:auth --maxWorkers=1
pnpm exec vitest run src/modules/identity/private-profile.test.ts --maxWorkers=1
pnpm typecheck
pnpm lint
pnpm build
pnpm exec playwright test auth-labels.spec.ts auth-validation.spec.ts registration-select.spec.ts social-badges.spec.ts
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
| `/{locale}/onboarding`                       | Initial setup for provider-only users when both documents are available  |
| `/{locale}/account`                          | Private profile, notifications, providers, sessions, export and deletion |
| `/{locale}/fans/{nickname}`                  | Curated public profile, subject to privacy settings                      |
| `/{locale}/legal/privacy`, `/{locale}/rules` | Published consent and community rules                                    |

## Account navigation

The private account layout keeps the settings menu and profile drafts mounted across `/account`, `/account/notifications`, `/account/safety`, `/account/courses` and `/account/billing`. At 864 px and above the menu stays on the left. On smaller screens the back button returns focus to the selected menu item. The safety panel includes reports, appeals, blocked members and muted topics. The separate `/account/safety/appeal` route accepts an appeal token without a login session.

## Telegram

Set `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` without `@`, and an independently generated `TELEGRAM_WEBHOOK_SECRET` together. The webhook secret accepts 32–256 letters, digits, underscores or hyphens; do not reuse the bot token. Leave all three blank to hide Telegram sign-in.

Use BotFather's `/setdomain` to associate the deployed HTTPS domain with the bot's legacy login widget. Register the bot webhook with Telegram for `https://YOUR_ORIGIN/api/auth/telegram-webhook`, supplying the same `TELEGRAM_WEBHOOK_SECRET` as Telegram's `secret_token`. The endpoint requires `X-Telegram-Bot-Api-Secret-Token`; never put either secret in a frontend setting or callback URL. The deployment must permit Telegram to reach this HTTPS endpoint.

The widget posts signed data to `/api/auth/telegram`. Verification follows [Telegram's legacy widget algorithm](https://core.telegram.org/widgets/login-legacy): sorted `key=value` lines excluding `hash`, SHA256 of the bot token as the HMAC-SHA256 key, timing-safe comparison, a five-minute timestamp window and a ten-minute Redis replay reservation.

The phone fallback creates a five-minute browser-bound challenge through `/api/auth/telegram-start`, opens the bot's deep link, and asks the fan to confirm inside Telegram. `/api/auth/telegram-poll` completes only after confirmation by the matching Telegram sender and possession of the original httpOnly browser cookie. Polling has its own budget and does not consume email login attempts. Keep the configured popup-compatible COOP header on auth/account pages.

## Optional VK ID

`authVk` in `src/config/features.ts` defaults to `false`; disabled endpoints return 404. To enable it, configure `VK_CLIENT_ID` and `VK_REDIRECT_URI` together and register that exact callback URL in VK ID. For this application the callback is `https://YOUR_ORIGIN/api/auth/vk/callback`; start at `/api/auth/vk/start?locale=ru`. Account linking adds `link=1`.

The custom flow uses the [official VK ID exchange](https://github.com/VKCOM/vkid-web-sdk/blob/master/src/auth/auth.ts), PKCE, one-time Redis state and an httpOnly browser state cookie. Provider email claims never merge accounts. Linking requires a signed-in user and explicit intent; a provider already owned by another user cannot be claimed. Removing the last login method is rejected. Adding email to a provider account requires password validation and a fresh email proof before enabling that method.

## Sessions, access and trusted operations

Portal mutations validate Zod input and same-origin requests. Registration, confirmation and login share Redis limits of five requests per minute per email and per IP. Logout has a separate limit of five per minute per IP. A rate-limited response returns HTTP 429 with `Retry-After: 60`. Payload also locks login for ten minutes after five failures. Trust proxy headers only with `TRUST_PROXY_HEADERS=true` behind an edge that overwrites them. Otherwise direct clients share one IP counter. Redis failures deny authentication writes.

Password registration, change and reset require at least ten characters and a successful [HIBP k-anonymity check](https://haveibeenpwned.com/API/v3#PwnedPasswords). Only the first five SHA1 characters leave the server. An unavailable breach service returns a retryable failure.

Cookies contain Payload-signed JWTs and are httpOnly, SameSite=Lax, and Secure on HTTPS deployments. Ordinary portal sessions last one hour and use a browser-session cookie; “remember me” permits 30 days. Login rotates the device session. Payload's JWT strategy also checks the current user's `sessionVersion`, blocked/deleted state and built-in session membership. Password changes and “log out other devices” invalidate older sessions. Sensitive actions are recorded in the admin-only `authAuditLogs` collection.

Use `requireUser(headers)`, `requireRole(headers, roles)` or `requireEntitlement(headers, minimum)` in protected server entry points. Run user operations with `overrideAccess: false`; trusted identity transitions are the narrow server-controlled exception. Roles are `fan`, `vip`, `moderator`, `artist`, `admin`. VIP membership is synchronized by subscription events and expiry jobs, and paid access still requires a current active subscription to an active plan. Staff permissions follow the role matrix; a role string alone does not create an entitlement.

`authInternal`, `subscriptionEvent`, `authPasswordReset` and `skipPasswordBreachCheck` are trusted Local API request contexts used by specific domain operations or test/seed fixtures. Never derive them from request JSON, query strings, cookies or provider claims. Public registration always creates a fan; ordinary admin user edits cannot assign/remove VIP directly. Native reset-password writes use the portal reset flow so password policy and session invalidation cannot be bypassed.

## Consent, deletion and export

Registration resolves `personal-data-consent` and `community-rules` independently. Each published Page needs a title and body in the chosen locale and a `documentVersion`. Otherwise the form links to `/{locale}/auth/register?notice=privacy` or `?notice=rules` and uses `signup-2026-12-14` for that notice. Drafts remain private. The seeded documents require owner and legal review before publication.

Both checkboxes start unchecked. Successful confirmation records `consentPdVersion`, `consentRulesVersion` and UTC timestamps for the texts accepted. If a version changes, refresh the form, review the new terms and request a new code. Returning email users can open their accounts without onboarding. Login never backfills consent.

Birth dates are calendar dates (`YYYY-MM-DD`) checked against the UTC day. A saved date is read-only in the profile. The owner and authorized staff can read the date, year, Instagram handle and gender. Public profiles omit these fields even when visible. Anonymization clears them. The minimum age is 16. Adult content requires separate confirmation at age 18 or older (`src/config/portal.ts`).

Deletion immediately hides the account and revokes sessions. `account-anonymize` is queued for 30 days later; a successful login during that grace period reactivates the account. The job checks the exact deletion timestamp again before anonymizing, so an obsolete queued request cannot remove a reactivated account. It reassigns retained posts/uploads to the Deleted fan placeholder, wipes identity fields and retains required payment records.

Export requires a verified email login method. `account-export` builds a JSON/media ZIP in the private bucket and emails a signed `/api/account/export-download` link valid for 24 hours. `account-export-cleanup` removes the archive after that period. Keep the private bucket inaccessible to anonymous storage requests.

The default Payload jobs runner ticks every minute. Use a continuously running Node host or an explicitly operated worker; request-only/serverless hosting does not guarantee deletion, export, cleanup or subscription expiry execution. Monitor failed jobs and SMTP/S3 availability in addition to the health endpoint.

## Verification limits

Automated tests cover signed Telegram payloads, tampering, expiry, replay, browser-bound bot confirmation, email registration, sessions, roles, password reset, deletion/reactivation, anonymization and private export. Provider tests use test-only Telegram credentials and mock outbound bot calls. Live provider sign-in requires deployment credentials. Browser journeys check axe accessibility and record registration time using local Mailpit.

## Verified build — 2026-12-03

1,207 Vitest checks passed with coverage gates, including the five-role matrix. The focused auth/account suite passed 73 checks on PostgreSQL 16.16. Fresh migrations, full rollback and reapplication passed on an isolated PostgreSQL 16 database. Production build, typecheck, lint, catalogs and design-token checks passed.

The mobile/desktop Playwright run passed all 22 journeys and routing checks. The previous registration flow took 3.031 s on mobile and 3.151 s on desktop with local Mailpit. Lighthouse accessibility scored 100/100 on login, register, forgot, reset and verify pages in both languages. These results predate direct signup.

The pinned Payload 3.94.2 login operation writes its whole user snapshot when adding a session. The portal calls Payload's built-in credential/verification/lockout operation with a cloned session setting and then creates the stored session under a user row lock. Native login/refresh/logout endpoints use the same narrow session writes. A regression interrupts login with session revocation and verifies that the version cannot move backward. Use `authenticatePassword` and the session helpers for new login callers rather than bypassing this boundary.

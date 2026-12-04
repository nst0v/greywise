# Community safety

Open `/admin/moderation` as a moderator, artist or administrator. Hate and harassment have priority 1. The content tab also includes automatic holds, even if nobody reports them. Open context to see nearby replies, earlier reports and member history; this creates a private-data view receipt. Choose a bilingual reply template and resolve one item or a selected batch. Admins can inspect the immutable `moderationActions` and `privateDataViews` collections.

New members' first three contributions need human approval. Hidden/deleted approvals stop contributing to trust; staff can revoke trust. Links also require an account at least three days old. Both language filters run on mixed text. Block rules save evidence as hidden rather than publishing it. Automation never bans or mutes. Public text cannot contain detected personal data. The image driver returns unavailable until the owner selects a provider, keeping images in human review. Review-time text uses the measured average of the latest 100 first human decisions within 30 days; an edit resets the submission time. With no valid samples it falls back to `portal.moderation.averageReviewMinutes`. This is a recent average, not a promised SLA.

Every thread, reply, upload and public profile has reporting controls. `/ru/account/safety` and `/uk/account/safety` show personal reports, resolutions, appeals and blocked/muted IDs. The global safety link allows reporting a shared portal URL. Blocking filters content and suppresses notifications; thread mute suppresses all notifications from that discussion. Activity privacy hides profile activity and the leaderboard. It does not erase the author's attribution from existing conversations.

Changing the published community rules' `documentVersion` requires renewed explicit acceptance before posting. The rules UI reads that CMS version rather than assuming a deploy means consent. Staff editorial actions remain available.

Appeals go to a different moderator. A sanction queues a limited signed appeal link for a verified contact, so a banned account can appeal without regaining a session. The token grants only one action's appeal and expires after `portal.legal.appealLinkHours`. Resolved appeals cannot be submitted again. With a single moderator, ask an additional independent moderator to review; the original actor cannot approve their own appeal.

The hourly `privacy-retention` task expires pending fan uploads after the configured seven days, queues storage cleanup, retries overdue deleted-account anonymization, and clears raw webhook JSON after 90 days. Financial event IDs and normalized processing data remain. Upload state is rechecked under a row lock before cleanup. Retention and legal settings are in `src/config/portal.ts`; the owner and lawyer must approve them before launch. Scheduled jobs require the long-running worker described in the deployment docs.

Verification:

```sh
pnpm db:migrate
pnpm test:moderation
pnpm typecheck
pnpm lint
pnpm exec playwright test --config playwright.safety.config.ts
```

The Playwright journey uses a 390 px viewport, opens context, resolves ten hateful reports with a saved bilingual response, checks the reporter's Ukrainian resolutions and asserts under three minutes. A timed browser run demonstrates the software journey; a real moderator should repeat it on their phone before launch. The safety configuration reuses a running preview or starts development mode. Run it serially after warming the admin route on memory-constrained development hosts.

The schema/catalog migrations are additive in the forward direction. Back up before a rollback: generated enum/table down migrations cannot preserve newly created moderation records or new enum values. Legal/catalog data migrations deliberately retain operator content.

Verified on 2026-12-04:

- `pnpm test:moderation`: 176 tests passed, including 39 clean corpus samples and obfuscated RU/UK/PII fixtures.
- Design token/component checks: 10 tests passed. Upload checks: 33 passed; six native-video checks skipped without the optional codecs.
- The 390 px Chromium journey passed in 11 seconds, including context, ten resolutions, Ukrainian reporter replies and minimum 44 px controls.
- All six legal document URLs and help returned HTTP 200 in both locales. A fresh disposable PostgreSQL 18 database migrated from zero; the existing database upgraded successfully. Deployment PostgreSQL 16 was not started for this task.
- `pnpm lint` and `pnpm typecheck` passed. Legal development seeding ran twice without duplicates or replacing operator drafts.

Production build, physical-phone timing and real SMTP/Telegram delivery were not run. The image provider remains a deliberate unavailable stub; the owner still needs to choose support resources and obtain the qualified legal review in `docs/legal.md` before public launch.

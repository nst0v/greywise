# Fan identity and account lifecycle

- Extend Payload users auth with verification, lockout, provider identities and versioned sessions.
- Keep fan registration and sensitive mutations behind validated `/api/auth/*` and `/api/account/*` endpoints.
- Add Telegram signature, freshness, replay and deep-link verification; optional VK uses PKCE and state.
- Reuse Redis for email/IP limits, provider challenges, replay prevention and active sessions.
- Add password breach checks and recipient-language React Email verification/reset/export templates.
- Implement three-step onboarding, versioned consent records and configurable age thresholds.
- Add mobile auth/account pages and public `/[locale]/fans/[nickname]` profiles using existing tokens.
- Validate/crop/re-encode avatars; preserve privacy, badges and paginated upload queries.
- Queue 30-day anonymization and JSON/media export through Payload Jobs with private signed downloads.
- Enforce role/entitlement helpers and subscription-owned VIP membership; log sensitive account actions.
- Generate and commit additive PostgreSQL migrations and refreshed Payload types.
- Test Telegram tampering/freshness/replays, password/nickname policies, roles, sessions and lifecycle.
- Run an email verification/onboarding/deletion/reactivation/export Playwright journey and accessibility checks.
- Risks: external Telegram/VK credentials and real mail delivery require deployment configuration; legal pages need lawyer review.

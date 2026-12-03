# Payments in test mode

EUR is primary; a saved profile currency overrides the initial choice. Prices are explicit:

| Plan   | EUR/month | RUB/month | UAH/month |
| ------ | --------: | --------: | --------: |
| Fan    |      1.99 |       199 |        99 |
| Star   |      4.99 |       499 |       249 |
| Legend |      9.99 |       999 |       499 |

A year costs ten months. Plans and localized perks are editable at `/admin/collections/plans`.

Run with Node 22.23.5+ (below Node 23) and pnpm 10.34.9:

```sh
pnpm db:migrate
pnpm db:seed
pnpm test:payments
pnpm typecheck
pnpm lint
pnpm build
pnpm test:e2e tests/e2e/payments.spec.ts --project=mobile-chromium
```

Keep `PAYMENTS_DEFAULT_PROVIDER=fake` and `PAYMENTS_MODE=test` (defaults). Start the built app with `pnpm start`, or use `pnpm dev` separately from the browser suite. The Playwright suite starts its own production server.

Open `http://localhost:3000/ru/vip` or `/uk/vip`. Choose monthly/yearly and EUR/RUB/UAH, select a plan, then sign in if prompted. Checkout shows a summary and optional promo code. The Fake checkout has success, failure and pending buttons; success runs the same verified webhook Payload Job immediately so a phone demo takes only a few taps. No real card or secret is needed.

At `/ru/account/billing` (or `/uk/account/billing`) check the current plan, paid-through date, next amount and paginated payment history. Test controls simulate successful/failed renewals, repeat a webhook or refund a payment. Cancel offers a one-month pause or a cheaper next plan before confirmation. Current paid access continues after cancellation. During grace use the repeat-payment button to open hosted checkout. Immediate upgrades keep the period end and charge only the prorated difference.

For courses, enable native checkout on a published, available course and fill a tariff with explicit prices. Its purchase button opens `/[locale]/checkout?kind=course&productId=ID&tariff=TARIFF_ID`. Success creates a native enrollment; `/[locale]/account/courses` and protected episode bodies use that enrollment. A refund expires only the grant created by that payment. Shop orders use their authorized owner, available SKU prices and current purchased level for VIP prices; no submitted amount or role controls the charge.

Promo codes are managed at `/admin/collections/promoCodes`; percent/fixed discounts enforce currency, plan, limits and date windows. Gift purchase and redemption are hidden while `src/config/features.ts` has `giftSubscriptions: false`; enable that flag for the tested gift journey. Codes become available to the buyer after successful payment and are single-recipient redeemable.

Webhook endpoint: `POST /api/webhooks/payments/[fake|stripe|yookassa|genericUa]`. Requests never authorize themselves by payment ID. Fake requires fresh HMAC; Stripe uses its signing secret; YooKassa verifies against its authenticated API. Inspect raw JSON, normalized event, attempts and lastError at `/admin/collections/webhookEvents`; inspect exhausted/backoff tasks at `/admin/collections/payload-jobs`. Retry the job there after fixing configuration or use Payload Jobs Local API. Do not edit stored normalized events to simulate payment; use the signed simulator.

The automatic minute runner schedules maintenance, renewal execution, expiry, pending Fake cleanup and per-channel messages. Run it on a persistent Node process; serverless hosts need an authenticated external job runner. Reminders use the recipient language and timezone, plus the saved currency. Mailpit is local at `http://localhost:8025`; Telegram delivery requires the already-supported bot configuration and linked recipient.

To use provider sandboxes, set `PAYMENTS_DEFAULT_PROVIDER=configured`, keep `PAYMENTS_MODE=test`, and supply the matching `.env.example` Stripe/YooKassa keys and webhook registration. Select `fake` individually for currencies whose real adapter is not configured. Live mode requires explicit `PAYMENTS_MODE=live`, matching live keys and configured providers. GenericUa is the requested skeleton and rejects payment until the WayForPay implementation is provided. Live account onboarding, real charges, external webhook registration and merchant fiscal settings were not exercised here.

Verified locally on 2026-12-03: `pnpm test:payments --maxWorkers=2` — 85 tests passed; the related access/identity/media/content regression set — 239 tests passed. `pnpm lint`, `pnpm typecheck`, `pnpm design:check` and the production build passed. Fresh migrations in an isolated PostgreSQL database produced three plans with eighteen prices.

The production mobile Chromium suite passed all six scenarios in 53 seconds, including RU/UK pricing and axe, course failure/pending/success/enrollment, billing/cancel, authenticated receipt download and anonymous receipt denial. Measured Fake purchases: Fan/EUR 1.987 s, Star/RUB 1.800 s, Legend/UAH 1.975 s. This verifies the browser flow; physical phones and live payment/delivery accounts were not used.

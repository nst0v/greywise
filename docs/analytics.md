# First-party analytics

The artist and admin use `/admin/analytics`; moderators cannot open the report or its JSON/CSV endpoint. The mobile dashboard shows finance only to artist/admin. Currency amounts remain integer minor units; annual recurring amounts are divided by twelve and rounded once per currency. The dashboard identifies test payment data rather than presenting it as real proceeds.

## Consent and data

Optional analytics is enabled in `src/config/portal.ts` and remains silent until the existing versioned cookie choice explicitly permits it. The browser sends the path, locale, referrer URL and three bounded marketing values to its own `/api/analytics/visit` endpoint. Only the referrer **host** is stored; queries and fragments are removed from paths. There are no external tracking requests and no stored IP addresses, email addresses or raw user agents.

A random HTTP-only, SameSite=Lax cookie lasts ninety days. Only its HMAC is stored. A consented registration links the first browser visitor to an HMAC of the account ID through the event bus and a Payload Job. This includes registrations awaiting email verification. An authenticated page visit repairs a missed registration attribution. Existing accounts do not count as new registrations. One account maps to one visitor and one visitor maps to its first account, preventing multiple devices from multiplying registrations.

Successful payment records produce VIP/course conversions through durable Jobs. Browser events cannot claim a purchase. Registration reconciles earlier successful payments too, so job ordering does not lose a conversion. Conversion totals describe first successful purchases, including historical purchases later refunded; they are not net revenue. Checkout and payment providers remain in TEST mode.

Withdrawal deletes the current browser pseudonym and its daily activity. Aggregated page-view counts contain no visitor key and remain. Daily pseudonymous activity is removed after ninety days; inactive visitor rows are removed ninety days after their last visit. Account anonymization queues removal of its linked visitor/activity records. Rotating `PAYLOAD_SECRET` intentionally breaks old HMAC attribution; aggregate counts survive.

Country comes only from `x-vercel-ip-country` when `TRUST_PROXY_HEADERS` is enabled. The trusted proxy must supply/replace that header. Otherwise the report says the country is unknown. A locale never implies a country.

## Reading the numbers

- The funnel is the cohort whose first visit falls in the selected UTC period. Registrations and first purchases must follow the first visit and occur before the period ends. A browser without consent is absent from every stage.
- DAU and WAU are distinct consented browser pseudonyms for the UTC day and the last seven UTC days. They are not a count of every signed-in member.
- Retention weeks begin Monday, UTC. A cohort counts distinct visitors who returned in each later week. The current week is partial; future weeks have no value. Reports accept at most ninety days.
- New fans show seven/thirty days, new VIPs and course sales thirty days. Popular threads count visible replies over seven days. Low stock means at most five available units. Churn means lost paid access over thirty days divided by the previously paid subscriber base, excluding members with another still-current subscription.
- CSV exports the displayed summary, all daily rows, and the clearly labelled first twenty paths/sources/country-language pairs. Spreadsheet formulas are escaped. No pseudonymous visitor or account keys appear in the export.

## Instagram links

Edit Short Links in Payload. `/go/music`, `/go/club` and `/go/courses` are seeded without overwriting existing destinations. `targetPath` remains the fallback; `localizedTarget` has independent ru/uk values for different editorial slugs. The saved locale cookie wins over the language header. A single 307 preserves the query. Destination validation rejects external URLs, admin/API destinations and redirect loops.

With valid consent, `/go/[slug]` increments a daily source aggregate at that path and the link counter. It stores referrer host and UTM source/medium/campaign; legacy `?from=instagram` becomes the source when UTM source is absent. Without consent the link still redirects and stores nothing. A rate-limit or analytics-write failure does not break the destination. The scoped integration test measures ten warm in-process redirects with database and Redis writes, each under 100 ms. Cold app initialization, network travel and third-party hosting latency are outside that measurement.

## Verification

```sh
NODE_OPTIONS='--max-old-space-size=768' pnpm exec vitest run --maxWorkers=1 src/modules/analytics src/modules/legal/analytics-consent.test.ts tests/unit/portal-redirects.test.ts tests/integration/analytics.test.ts
```

The persisted fixture asserts exactly four visitors, three registrations, one VIP purchase and two course purchases, plus daily language/source counts and weekly retention. It also checks payment truth, role denial, consent withdrawal and localized short-link source recording. Use `/api/analytics/report?from=2040-01-02&to=2040-01-15` with an authenticated editor for JSON; append `&format=csv&locale=uk` for Ukrainian CSV. The future dates are reserved synthetic test dates and fixtures are removed after the suite.

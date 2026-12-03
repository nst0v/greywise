# Payments and entitlements

- Reuse commerce collections, Payload transactions, jobs, event listeners and the brand UI.
- Seed Fan, Star and Legend with independent EUR, RUB and UAH monthly/yearly prices.
- Prefer EUR, then RUB, then UAH; retain an explicit profile currency choice.
- Add typed provider contracts, Fake checkout/simulator, YooKassa and Stripe adapters; reserve generic UA config.
- Default every environment to test payments; validate live provider keys only through env.ts.
- Serialize checkout by user and stable intent; persist provider idempotency keys before network calls.
- Store verified webhook payloads, deduplicate provider/event IDs, queue transactional processing with backoff.
- Implement subscription transitions, grace, cancel, scheduled plan changes and prorated upgrades centrally.
- Resolve VIP level and course ownership from the entitlement service; synchronize the derived role.
- Add localized pricing, checkout/result, billing/retention/history/receipts and my-courses pages.
- Add transactional promo limits and paid gift redemption behind the existing feature flag.
- Schedule renewals, reminders, dunning, expiry and abandoned-checkout cleanup through Payload Jobs.
- Generate additive migrations and types; expose operational payment failures in the admin.
- Cover replay, concurrent checkout, refund, enrollment, grace, upgrade and role equivalence with tests.
- Verify local PostgreSQL integration, phone-size Fake journeys, bilingual catalogs, lint, types and build.
- Risks: real provider accounts, fiscal configuration and external delivery need deployment credentials.

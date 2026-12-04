# Merch shop and limited drops

- Reuse Products, Carts, Orders, StockReservations, PromoCodes and the test PaymentProvider.
- Add controlled stock adjustments, private interest subscriptions and additive schema fields.
- Keep shopCheckout disabled by default; catalog and interest forms remain available.
- Build localized editorial catalog, product gallery, variants, filters and related products.
- Add guest-token carts, login merge, currency locks and explicit price-change confirmation.
- Validate checkout contact and country addresses; Pickup works and carrier adapters fail closed.
- Reserve stock for fifteen minutes under sorted PostgreSQL row locks and expire through Jobs.
- Enforce VIP drop windows and per-person limits at checkout and payment settlement.
- Integrate settlement, replay-safe stock changes, cancellation and provider refunds.
- Queue bilingual order and drop/restock email/Telegram notifications through the event bus.
- Add mobile order tracking, admin fulfillment, reasoned adjustments, packing PDF and CSV.
- Generate and apply additive Payload migrations; regenerate types and the admin import map.
- Test twenty concurrent checkouts for five units, merge, currencies, promo and showcase gates.
- Verify phone journeys and measure LCP under throttled 4G; run checks with one worker.
- Risks: external carriers and live payments stay unavailable; delivery needs configured transports.

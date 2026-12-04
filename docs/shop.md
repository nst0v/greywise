# Merch shop

Use Node 22.23.5 and pnpm 10.34.9. Migrate the database before starting:

The existing local workstation has the verified Node runtime here:

```sh
export PATH="/home/nikita/.local/share/greywise-node/node-v22.23.5-linux-x64/bin:$PATH"
```

```sh
pnpm db:migrate
pnpm generate:types
pnpm generate:importmap
pnpm test:shop
pnpm typecheck
pnpm lint
```

The shop opens at `/ru/shop` and `/uk/shop`. Products use `/ru/shop/p/<slug>`.
The phone-friendly operations panel is `/admin/shop`; the ordinary product editor remains in `/admin/collections/products`.

`src/config/features.ts` keeps `shopCheckout: false` by default. In this showcase mode, products and email/linked-Telegram interest forms work, while `/ru/shop/cart`, `/ru/shop/checkout`, `/ru/shop/orders` and their Ukrainian equivalents return 404. Merch API cart/quote/checkout/cancel and direct order-payment entry points are closed too. Existing subscription and course payment journeys remain independent.

For a local test drop, set `shopCheckout` to true, keep `PAYMENTS_MODE=test` and `PAYMENTS_DEFAULT_PROVIDER=fake`, then rebuild/restart. Publish a category and bilingual product with currency prices, variant SKU/size/color, stock and limits. Set `isDrop`, a future UTC `dropAt` and `vipEarlyAccessMinutes`. An active paid subscription opens the VIP window; a plain fan waits until `dropAt`. The derived `vip` role alone grants no perk.

Add a variant, open `/ru/shop/cart`, and continue to `/ru/shop/checkout`. Sign in to merge a guest cart, select Pickup, enter test contact data, optionally apply a promo and consent to the order. The server holds stock for fifteen minutes. Complete the hosted FakeProvider simulator; its result links to `/ru/shop/orders/<id>`. A paid order can be canceled before packing; its provider refund is processed by Jobs. In `/admin/shop`, pack, add tracking, ship and mark delivery. Adjust stock with a reason, download the packing PDF or export the displayed twenty-order CSV page.

The minute `shop-maintenance` job releases expired stock and queues due interest notifications. `shop-order-message` and `shop-interest-message` deliver localized mail and linked Telegram messages; SMTP and Telegram credentials must be configured for external delivery. Job retries and failures are visible in Payload. Tests stub transport delivery and use reserved `example.invalid` contacts.

`pnpm test:shop` covers actual PostgreSQL row locking, twenty concurrent HTTP checkouts for five units, Fake payment replay, late capture refunds, cancellation, guest merge, currency locks, price changes, promos, VIP drop boundaries, opt-ins and admin protections. No live payment or carrier request is made. CDEK, Russian Post and Nova Poshta remain unavailable interface stubs.

Browser and performance verification results are recorded in `docs/shop-verification.json` after the phone journeys complete.

Run the browser suite against a production build with port 3000 free (Playwright starts and stops its own server):

```sh
NODE_OPTIONS=--max-old-space-size=1536 pnpm build
pnpm exec playwright test tests/e2e/shop.spec.ts --project mobile-chromium
```

Run once with checkout enabled to exercise the VIP/Fake purchase and LCP cases, then with the default disabled flag to exercise Russian and Ukrainian showcase opt-ins and 404s. The suite deliberately skips cases belonging to the other mode. The recorded LCP uses three cold-browser samples per page, a 390×844 viewport, 150 ms latency, 1.6 Mbit/s download and CPU slowdown ×4 on a local warmed server. It is a reproducible laboratory check, not a field-traffic claim.

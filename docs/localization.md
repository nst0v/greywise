# Localization

`src/i18n/config.ts` defines locale identity, native accessible labels, Open Graph codes and manual default currencies. Russian is the default; public routes always include a locale. The bare root authenticates the user and reads their current stored preference before considering `NEXT_LOCALE` or Accept-Language. Ukrainian browser ranges with positive quality win over other browser ranges. Unknown prefixes return 404.

## Catalogs and checks

Catalogs live in `messages/{locale}/{namespace}.json`. Common interface messages are always available; domain namespaces load through `routeNamespaces`. `getClientMessages` limits the messages serialized into interactive components. Empty namespaces belong to product operations that are not implemented yet; common messages supply the empty portal shells.

`pnpm i18n:check` checks exact keys, unused source keys, ICU syntax/arguments/plural categories, Ukrainian characters and a short Russian-only stoplist. It also rejects stale generated registry files. All counted messages have `one`, `few`, `many` and `other`; decimal values are tested. Use next-intl translation interpolation and formatters for complete sentences, dates, relative times, numbers and manually entered prices.

`pnpm i18n:generate` rebuilds synchronous common/admin registries and Payload language imports. Build and development startup run it automatically. To add a supported Payload locale, edit locale configuration and add the matching namespace files, then run generation, `pnpm generate:types` and the normal `pnpm payload migrate:create` / `pnpm db:migrate` workflow. Commit generated artifacts and migrations; do not push schemas.

## Content and switching

`Pages` stores localized title, slug, Lexical body and SEO fields. A composite `(slug, _locale)` database index enforces locale-specific uniqueness alongside friendly validation. Public reads use `overrideAccess: false`, published-only access and explicit fallback selection. A fallback uses one coherent source document, labels its original language, and retains the requested-locale URL in canonical/JSON-LD while setting `inLanguage` to the source language.

Server-rendered page/template components fill `LocaleAlternatesProvider` with unprefixed sibling paths resolved from Payload. The template places header and footer inside the same provider and remounts on navigation, avoiding cached layout links from a previous document. New domains with localized slugs must resolve their alternates there as well as in their page metadata.

`LocaleSwitcher` uses next-intl navigation, preserves query parameters, hash and scroll, and announces completion. The protected server action validates the locale, enforces same-origin writes/rate limits, saves only the authenticated user's own document, and sets the httpOnly preference cookie. A failed save leaves a normal click on the current page and announces an error.

The custom admin language controls save the same preference and invoke Payload's own language switch. A bridge restores stored language on another browser and remembers changes made through the native selector. Copy RU to UA fills missing fields only under a row lock; it preserves existing Ukrainian text. List chips track explicit coverage independently of public fallback.

## Delivery and verification

Sitemap discovery starts at `/sitemap.xml`; `/sitemap/ru.xml` and `/sitemap/uk.xml` include published editorial pages and all enabled registry routes and their explicit bilingual skeleton examples. Canonical, hreflang and Open Graph metadata use next-intl paths. Robots are available globally and per locale.

Recipient email, Telegram and notification rendering accepts the recipient's stored language; it sends nothing itself. UGC retains its authored text and optional language, with the own-language filter off by default. Prices are integer minor units in explicitly entered currencies; no exchange conversion takes place.

`pnpm run ci` checks lint, catalogs, strict types, unit/integration tests and the production build. `pnpm test:e2e` checks both browser projects, including sitemap crawling, source metadata, translated slugs, fallback, authentication across contexts and admin persistence. API fixtures preserve CSRF Origin headers and respect Retry-After. CI isolates the browser projects so the real write limiter remains enabled.

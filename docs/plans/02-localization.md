# 02 — Russian and Ukrainian throughout the portal

1. Centralize locale names, codes, currencies and routing in src/i18n/config.ts.
2. Negotiate the root URL from authenticated preference, cookie and Accept-Language.
3. Keep API/admin/webhooks unprefixed; reject unsupported locale prefixes.
4. Split messages by locale and namespace, load only route namespaces into clients.
5. Enforce key usage, ICU parity and Ukrainian vocabulary in the catalog gate.
6. Add accessible desktop/mobile/footer switchers and server-resolved slug alternates.
7. Persist locale in users through authorized, validated, rate-limited server actions.
8. Add localized editorial documents, localized slugs, rich text, SEO and admin tools.
9. Commit Payload migrations and generated types; retain existing collection access rules.
10. Add explicit public content fallback with an original-language label.
11. Generate canonical/hreflang, locale sitemaps, robots and inLanguage JSON-LD.
12. Define locale-aware prices, recipient messages and untranslated UGC language policies.
13. Add native navigation/auth/errors/footer/cookie copy and font coverage inspection.
14. Test plurals, negotiation, authorization, validation, translated-slug switching and crawl.
15. Verify lint, catalogs, strict types, unit/integration tests, build and browser journeys.
16. Risks: middleware cannot initialize Payload; authenticate root negotiation in a Node route.
17. Domain features remain disabled; reusable policies do not introduce unfinished shop/forum UI.

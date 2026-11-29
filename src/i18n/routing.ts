import { defineRouting } from 'next-intl/routing';

import { defaultLocale, locales } from './config';

export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: 'always',
  localeDetection: false,
  // Metadata resolves editorial sibling slugs. Automatic links assume identical paths.
  alternateLinks: false,
  // The validated server action owns our httpOnly preference cookie.
  localeCookie: false,
});

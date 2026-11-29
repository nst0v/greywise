import { defaultLocale, isLocale, locales } from './config';
import { adminMessages } from './generated-catalogs';

import type { Locale } from './config';

export type AdminMessages = (typeof adminMessages)[Locale];

export function getAdminMessages(locale: string | null | undefined): AdminMessages {
  return adminMessages[locale && isLocale(locale) ? locale : defaultLocale];
}

export function adminLabels(selector: (messages: AdminMessages) => string): Record<Locale, string> {
  return Object.fromEntries(
    locales.map((locale) => [locale, selector(adminMessages[locale])]),
  ) as Record<Locale, string>;
}

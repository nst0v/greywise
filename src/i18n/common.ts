import { defaultLocale, isLocale } from './config';
import { commonMessages } from './generated-catalogs';

import type { Locale } from './config';

export type CommonMessages = (typeof commonMessages)[Locale];

export function getCommonMessages(locale: string | null | undefined): CommonMessages {
  return commonMessages[locale && isLocale(locale) ? locale : defaultLocale];
}

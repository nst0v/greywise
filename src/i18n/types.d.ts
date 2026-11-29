import type { Locale } from './config';
import type { Catalog } from './messages';

declare module 'next-intl' {
  interface AppConfig {
    Locale: Locale;
    Messages: Catalog;
  }
}

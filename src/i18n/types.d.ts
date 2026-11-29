import type { Locale } from './config';
import type ru from '@/messages/ru.json';

declare module 'next-intl' {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof ru;
  }
}

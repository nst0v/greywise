export const localeConfig = {
  ru: {
    name: 'Русский',
    ariaLabel: 'RU — Русский: переключить язык',
    short: 'RU',
    og: 'ru_RU',
    hreflang: 'ru',
    currency: 'RUB',
  },
  uk: {
    name: 'Українська',
    ariaLabel: 'UA — Українська: перемкнути мову',
    short: 'UA',
    og: 'uk_UA',
    hreflang: 'uk',
    currency: 'UAH',
  },
} as const;

export type Locale = keyof typeof localeConfig;
export type Currency = 'RUB' | 'UAH' | 'EUR';
export const locales = Object.keys(localeConfig) as [Locale, ...Locale[]];
export const currencies = ['RUB', 'UAH', 'EUR'] as const;
export const defaultLocale: Locale = 'ru';

export function isLocale(value: string): value is Locale {
  return Object.hasOwn(localeConfig, value);
}

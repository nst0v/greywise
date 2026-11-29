export const localeConfig = {
  ru: {
    name: 'Русский',
    ariaLabel: 'Переключить язык на русский',
    short: 'RU',
    og: 'ru_RU',
    hreflang: 'ru',
    currency: 'RUB',
  },
  uk: {
    name: 'Українська',
    ariaLabel: 'Перемкнути мову на українську',
    short: 'UA',
    og: 'uk_UA',
    hreflang: 'uk',
    currency: 'UAH',
  },
} as const;

export type Locale = keyof typeof localeConfig;
export type Currency = (typeof localeConfig)[Locale]['currency'];
export const locales = Object.keys(localeConfig) as [Locale, ...Locale[]];
export const defaultLocale: Locale = 'ru';

export function isLocale(value: string): value is Locale {
  return Object.hasOwn(localeConfig, value);
}

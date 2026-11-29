import { defaultLocale, isLocale, type Locale } from '@/i18n/config';

export function negotiateLocale({
  userLocale,
  cookieLocale,
  acceptLanguage,
}: {
  userLocale?: string | null;
  cookieLocale?: string | null;
  acceptLanguage?: string | null;
}): Locale {
  if (userLocale && isLocale(userLocale)) return userLocale;
  if (cookieLocale && isLocale(cookieLocale)) return cookieLocale;
  // Product policy deliberately gives any acceptable Ukrainian range precedence.
  const wantsUkrainian = (acceptLanguage ?? '').split(',').some((entry) => {
    const [range, ...parameters] = entry.trim().toLowerCase().split(';');
    const quality = parameters.find((parameter) => parameter.trim().startsWith('q='));
    return /^uk(?:-|$)/u.test(range ?? '') && (!quality || Number(quality.trim().slice(2)) > 0);
  });
  return wantsUkrainian ? 'uk' : defaultLocale;
}

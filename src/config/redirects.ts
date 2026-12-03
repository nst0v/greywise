import { defaultLocale, locales } from '../i18n/config';

// Only observed old paths belong here; course/post mappings need the source export.
export const legacyBlogRedirects = [{ source: '/', destination: '/courses' }] as const;

export const portalRedirects = locales.map((locale) => ({
  source: `/${locale}/privacy`,
  destination: `/${locale}/legal/privacy`,
  permanent: true,
}));

export const legacyBlogHost = '(www\\.)?greywiese\\.blog';
export const legacyBlogLocale = defaultLocale;
export const isLegacyBlogHost = (host: string) =>
  new RegExp(`^${legacyBlogHost}(?::\\d+)?$`, 'u').test(host);

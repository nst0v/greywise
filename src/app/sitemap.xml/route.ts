import { locales } from '@/i18n/config';
import { env } from '@/lib/env';

export function GET() {
  const entries = locales.map((locale) => {
    const location = new URL(`/sitemap/${locale}.xml`, env.NEXT_PUBLIC_SITE_URL).toString();
    return `<sitemap><loc>${location.replace(/&/gu, '&amp;')}</loc></sitemap>`;
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join('')}</sitemapindex>`,
    {
      headers: { 'Content-Type': 'application/xml; charset=utf-8' },
    },
  );
}

import { isLocale } from '@/i18n/config';
import { getCatalog } from '@/i18n/messages';
import { getContentList } from '@/modules/public-content/service';
import { localizedUrl } from '@/modules/seo/metadata';

export const dynamic = 'force-dynamic';
const xml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
export async function GET(_request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return new Response(null, { status: 404 });
  const [list, catalog] = await Promise.all([getContentList('posts', locale), getCatalog(locale)]);
  const items = list.docs
    .filter((doc) => doc.minLevel === 0)
    .map(
      (doc) =>
        `<item><title>${xml(doc.title)}</title><link>${xml(localizedUrl(locale, doc.pathname))}</link><guid isPermaLink="true">${xml(localizedUrl(locale, doc.pathname))}</guid><description>${xml(doc.description)}</description>${doc.publishedAt ? `<pubDate>${new Date(doc.publishedAt).toUTCString()}</pubDate>` : ''}</item>`,
    )
    .join('');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${xml(catalog.site.name)}</title><link>${xml(localizedUrl(locale, '/journal'))}</link><description>${xml(catalog.site.description)}</description><language>${locale}</language>${items}</channel></rss>`,
    {
      headers: {
        'content-type': 'application/rss+xml; charset=utf-8',
        'cache-control': 'public, max-age=60',
      },
    },
  );
}

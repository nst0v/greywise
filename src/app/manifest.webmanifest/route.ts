import { defaultLocale, isLocale } from '@/i18n/config';
import { portalManifest } from '@/modules/pwa/manifest';
import { ogAssets } from '@/modules/seo/og-assets';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const requested = new URL(request.url).searchParams.get('locale');
  const locale = requested && isLocale(requested) ? requested : defaultLocale;
  return Response.json(portalManifest(locale, await ogAssets()), {
    headers: {
      'content-type': 'application/manifest+json',
      'cache-control': 'public, max-age=3600',
    },
  });
}

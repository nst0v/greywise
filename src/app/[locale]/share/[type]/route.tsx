import { ImageResponse } from 'next/og';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';

import { ogAssets } from '@/modules/seo/og-assets';
import { shareTypes } from '@/modules/seo/share-type';
import { staticPageCopy } from '@/modules/seo/static-copy';

export const runtime = 'nodejs';
const paramsSchema = z.object({ locale: z.enum(['ru', 'uk']), type: z.enum(shareTypes) });

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: string; type: string }> },
) {
  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) return new Response(null, { status: 404 });
  const { locale, type } = parsed.data;
  const [brand, page, t] = await Promise.all([
    ogAssets(),
    staticPageCopy(locale, type === 'home' ? '/' : `/${type}`),
    getTranslations({ locale, namespace: 'site' }),
  ]);
  if (!page) return new Response(null, { status: 404 });
  const dark = ['music', 'community', 'vip'].includes(type);
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        padding: 64,
        background: dark ? brand.olive : brand.paper,
        color: dark ? brand.cream : brand.ink,
        fontFamily: brand.fontName,
      }}
    >
      <div style={{ display: 'flex', fontSize: 32 }}>{t('name')}</div>
      <div style={{ display: 'flex', fontSize: 68, lineHeight: 1.1, maxWidth: 1050 }}>
        {page.title}
      </div>
      <div style={{ display: 'flex', fontSize: 25, maxWidth: 950, lineHeight: 1.5 }}>
        {page.description}
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [{ name: brand.fontName, data: brand.font, weight: 400 }],
      headers: { 'cache-control': 'public, max-age=3600' },
    },
  );
}

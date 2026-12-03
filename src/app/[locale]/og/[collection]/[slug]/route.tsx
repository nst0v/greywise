import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { ImageResponse } from 'next/og';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';

import { getContentDetail } from '@/modules/public-content/service';
import { contentCollections } from '@/modules/public-content/types';

export const runtime = 'nodejs';
const paramsSchema = z.object({
  locale: z.enum(['ru', 'uk']),
  collection: z.enum(contentCollections),
  slug: z.string().min(1).max(200),
});
const assets = async () => {
  const [font, tokens] = await Promise.all([
    readFile(path.join(process.cwd(), 'public/fonts/GolosText-OG.ttf')),
    readFile(path.join(process.cwd(), 'src/styles/tokens.css'), 'utf8'),
  ]);
  const token = (name: string) => {
    const value = new RegExp(`--${name}:\\s*([^;]+);`, 'u').exec(tokens)?.[1]?.trim();
    if (!value) throw new Error('Missing OG design token');
    return value.replaceAll("'", '');
  };
  return {
    font: Uint8Array.from(font).buffer,
    paper: token('color-paper'),
    ink: token('color-ink'),
    olive: token('color-olive'),
    cream: token('color-cream'),
    fontName: token('font-og'),
  };
};
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: string; collection: string; slug: string }> },
) {
  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) return new Response(null, { status: 404 });
  const { locale, collection, slug } = parsed.data;
  const doc = await getContentDetail(collection, slug, locale);
  if (!doc) return new Response(null, { status: 404 });
  const [brand, t] = await Promise.all([assets(), getTranslations({ locale, namespace: 'site' })]);
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        padding: 64,
        background: brand.paper,
        color: brand.ink,
        fontFamily: brand.fontName,
      }}
    >
      <div style={{ display: 'flex', fontSize: 32 }}>{t('name')}</div>
      <div
        style={{
          display: 'flex',
          fontSize: 64,
          lineHeight: 1.1,
          maxHeight: 300,
          overflow: 'hidden',
        }}
      >
        {doc.title}
      </div>
      <div
        style={{
          display: 'flex',
          background: brand.olive,
          color: brand.cream,
          padding: 24,
          fontSize: 26,
        }}
      >
        {doc.subtitle || doc.description.slice(0, 120)}
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [{ name: brand.fontName, data: brand.font, weight: 400 }],
      headers: { 'cache-control': 'private, no-store', vary: 'Cookie, Authorization' },
    },
  );
}

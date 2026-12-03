import { ImageResponse } from 'next/og';
import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { getCatalog } from '@/i18n/messages';
import { getFanContext, readFanUpload } from '@/modules/fan-uploads/read';
import { relationId } from '@/modules/public-content/sanitize';
import { ogAssets } from '@/modules/seo/og-assets';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: string; id: string }> },
) {
  const parsed = z
    .object({ locale: z.enum(['ru', 'uk']), id: z.coerce.number().int().positive() })
    .safeParse(await params);
  if (!parsed.success || !isEnabled('fans') || !isEnabled('fanUploads'))
    return new Response(null, { status: 404 });
  const { payload, req } = await getFanContext(new Headers());
  const upload = await readFanUpload(payload, req, parsed.data.id).catch(() => null);
  if (!upload || upload.status !== 'approved' || upload.isAdult || upload.deletedAt)
    return new Response(null, { status: 404 });
  const brand = await ogAssets();
  const catalog = await getCatalog(parsed.data.locale, ['fans']);
  const author = upload.shareAttribution
    ? await payload.findByID({
        collection: 'users',
        id: relationId(upload.author) ?? 0,
        overrideAccess: true,
        depth: 0,
        select: { nickname: true },
      })
    : null;
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        padding: 64,
        background: brand.olive,
        color: brand.cream,
        fontFamily: brand.fontName,
      }}
    >
      <div style={{ display: 'flex', fontSize: 32 }}>{catalog.site.name}</div>
      <div style={{ display: 'flex', fontSize: 60, lineHeight: 1.15 }}>
        {(upload.caption || upload.textBody || catalog.fans.title).slice(0, 200)}
      </div>
      <div style={{ display: 'flex', fontSize: 28 }}>
        {author ? `by @${author.nickname}` : catalog.fans.gallery}
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [{ name: brand.fontName, data: brand.font, weight: 400 }],
      headers: { 'cache-control': 'private, no-store' },
    },
  );
}

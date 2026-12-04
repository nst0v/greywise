import { ImageResponse } from 'next/og';
import { createTranslator } from 'next-intl';
import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { getCatalog } from '@/i18n/messages';
import { getPublicProfile } from '@/modules/account/profile';
import { getLevel } from '@/modules/badges/levels';
import { ogAssets } from '@/modules/seo/og-assets';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(
  request: Request,
  { params }: { params: Promise<{ locale: string; nickname: string }> },
) {
  const parsed = z
    .object({ locale: z.enum(['ru', 'uk']), nickname: z.string().max(100) })
    .safeParse(await params);
  if (!parsed.success || !isEnabled('fans')) return new Response(null, { status: 404 });
  const { locale, nickname } = parsed.data;
  const profile = await getPublicProfile(nickname, locale, 1, request.headers);
  if (!profile) return new Response(null, { status: 404 });
  const brand = await ogAssets();
  const messages = await getCatalog(locale, ['badges']);
  const t = createTranslator({
    locale,
    messages,
    namespace: 'badges',
  });
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        padding: 88,
        background: brand.paper,
        color: brand.ink,
        fontFamily: brand.fontName,
      }}
    >
      <div style={{ display: 'flex', fontSize: 44 }}>{messages.site.name}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 48 }}>
        <div
          style={{
            display: 'flex',
            width: 140,
            height: 140,
            borderRadius: '50%',
            border: `5px solid ${brand.olive}`,
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 88,
          }}
        >
          {profile.nickname.slice(0, 1)}
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: profile.nickname.length > 16 ? 52 : 76,
            flexWrap: 'wrap',
            wordBreak: 'break-all',
          }}
        >
          @{profile.nickname}
        </div>
        <div style={{ display: 'flex', fontSize: 48, color: brand.olive }}>
          {t(getLevel(profile.stats.xp).key)}
        </div>
        {profile.memberNumber !== null && (
          <div style={{ display: 'flex', fontSize: 38 }}>
            {t('memberNumber', { number: String(profile.memberNumber).padStart(4, '0') })}
          </div>
        )}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {profile.badges.map((badge) => (
          <div
            key={badge.id}
            style={{
              display: 'flex',
              fontSize: 34,
              borderTop: `1px solid ${brand.ink}`,
              paddingTop: 20,
            }}
          >
            {badge.title}
          </div>
        ))}
      </div>
    </div>,
    {
      width: 1080,
      height: 1920,
      fonts: [{ name: brand.fontName, data: brand.font, weight: 400 }],
      headers: {
        'cache-control': 'private, no-store',
        'content-disposition': `inline; filename="fan-card.png"`,
      },
    },
  );
}

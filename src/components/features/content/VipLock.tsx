import { createTranslator } from 'next-intl';

import { getCatalog } from '@/i18n/messages';
import { Link } from '@/i18n/navigation';
import { getVipOffer } from '@/modules/access/offers';

import type { Locale } from '@/i18n/config';

export async function VipLock({
  state,
  locale,
  minLevel = 1,
}: {
  state: 'teaser' | 'upsell';
  locale: Locale;
  minLevel?: number;
}) {
  const t = createTranslator({
    locale,
    messages: await getCatalog(locale, ['access']),
    namespace: 'access',
  });
  const { currency, amount } = await getVipOffer(locale, minLevel);
  return (
    <aside className="vip-lock surface-olive">
      <h2>{t('title')}</h2>
      <p>{t('description')}</p>
      <Link
        className="pill-button"
        href={state === 'teaser' ? '/auth/login' : '/vip'}
        locale={locale}
      >
        {state === 'teaser' ? t('guest') : t('fan')}
      </Link>
      {state === 'upsell' && amount !== undefined && (
        <p>
          {t('price', {
            price: new Intl.NumberFormat(locale, { style: 'currency', currency }).format(
              amount / 100,
            ),
          })}
        </p>
      )}
    </aside>
  );
}

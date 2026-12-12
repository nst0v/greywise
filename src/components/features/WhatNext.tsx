import { getTranslations } from 'next-intl/server';

import { isRouteEnabled, routePath, type RouteId } from '@/config/routes';
import { Link } from '@/i18n/navigation';
import { getRouteLabels } from '@/modules/skeleton/labels';

import type { Locale } from '@/i18n/config';

export async function WhatNext({ locale, current }: { locale: Locale; current: RouteId }) {
  const t = await getTranslations({ locale, namespace: 'skeleton' });
  const candidates: readonly RouteId[] = [
    'journal',
    'questions',
    'community',
    'fans',
    'watch',
    'account',
    'about',
    'home',
  ];
  const destination = candidates.find((id) => id !== current && isRouteEnabled(id)) ?? 'home';
  const label = destination === 'account' ? t('join') : (await getRouteLabels(locale))[destination];
  return (
    <aside data-what-next="" aria-label={t('whatNext')}>
      <h2>{t('whatNext')}</h2>
      {destination === 'account' && <p>{t('joinHint')}</p>}
      <Link href={routePath(destination, locale)}>{label}</Link>
    </aside>
  );
}

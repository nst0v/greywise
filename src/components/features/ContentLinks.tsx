import { getTranslations } from 'next-intl/server';

import { isRouteEnabled, routePath, type RouteId } from '@/config/routes';
import { Link } from '@/i18n/navigation';
import { getRouteLabels } from '@/modules/skeleton/labels';

import type { Locale } from '@/i18n/config';

const relatedSections: readonly RouteId[] = [
  'journal',
  'questions',
  'fans',
  'community',
  'watch',
  'courses',
];

export async function ContentLinks({ locale, current }: { locale: Locale; current?: RouteId }) {
  const t = await getTranslations({ locale, namespace: 'skeleton' });
  const labels = await getRouteLabels(locale);
  const discussionEnabled = current !== 'thread' && isRouteEnabled('thread');
  const related = relatedSections.filter((id) => id !== current && isRouteEnabled(id)).slice(0, 3);
  return (
    <>
      {discussionEnabled && (
        <p>
          <Link href={routePath('thread', locale)}>{t('discussion')}</Link>
        </p>
      )}
      {related.length > 0 && (
        <nav aria-label={t('related')}>
          <h2>{t('related')}</h2>
          <ul>
            {related.map((id) => (
              <li key={id}>
                <Link href={routePath(id, locale)}>{labels[id]}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}

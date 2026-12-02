import { getTranslations } from 'next-intl/server';

import { routeBreadcrumbs, routePath, type RouteId } from '@/config/routes';
import { Link } from '@/i18n/navigation';
import { getRouteLabels } from '@/modules/skeleton/labels';

import type { Locale } from '@/i18n/config';

export async function Breadcrumbs({
  route,
  locale,
  childTitle,
}: {
  route: RouteId;
  locale: Locale;
  childTitle?: string;
}) {
  const t = await getTranslations({ locale, namespace: 'skeleton' });
  const labels = await getRouteLabels(locale);
  return (
    <nav aria-label={t('breadcrumbs')}>
      <ol>
        {routeBreadcrumbs(route).map((id) => (
          <li key={id}>
            {id === route && !childTitle ? (
              <span aria-current="page">{labels[id]}</span>
            ) : (
              <Link href={routePath(id, locale)}>{labels[id]}</Link>
            )}
          </li>
        ))}
        {childTitle && (
          <li>
            <span aria-current="page">{childTitle}</span>
          </li>
        )}
      </ol>
    </nav>
  );
}

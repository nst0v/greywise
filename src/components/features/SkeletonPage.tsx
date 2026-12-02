import { getTranslations } from 'next-intl/server';

import { Breadcrumbs } from '@/components/features/Breadcrumbs';
import { ContentLinks } from '@/components/features/ContentLinks';
import { WhatNext } from '@/components/features/WhatNext';
import { routeChildren, routePath, routes, routeSchema, type RouteId } from '@/config/routes';
import { Link } from '@/i18n/navigation';
import { pageJsonLd } from '@/modules/seo/metadata';
import { getRouteLabels } from '@/modules/skeleton/labels';

import type { Locale } from '@/i18n/config';

const contentRoutes: readonly RouteId[] = [
  'album',
  'track',
  'video',
  'fanVideo',
  'contest',
  'fanOfMonth',
  'fanProfile',
  'thread',
  'post',
  'course',
  'event',
  'product',
];

export async function SkeletonPage({ route, locale }: { route: RouteId; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'skeleton' });
  const labels = await getRouteLabels(locale);
  const children = routeChildren(route);
  const isContent = contentRoutes.includes(route);
  return (
    <main className="home-content" id="main-content">
      <Breadcrumbs locale={locale} route={route} />
      <h1>{labels[route]}</h1>
      <p>{t('description', { section: labels[route] })}</p>
      {'sample' in routes[route] && <p>{t('preview')}</p>}
      <p role="status">{t('empty')}</p>
      {children.length > 0 && (
        <nav aria-label={t('sections')}>
          <h2>{t('sections')}</h2>
          <ul>
            {children.map((id) => (
              <li key={id}>
                <Link href={routePath(id, locale)}>{labels[id]}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {route === 'account' && (
        <section aria-label={t('accountSections')}>
          <h2>{t('accountSections')}</h2>
          <ul>
            <li>{t('profile')}</li>
            <li>{t('settings')}</li>
            <li>{t('notifications')}</li>
            <li>{t('uploads')}</li>
            <li>{t('orders')}</li>
            <li>{t('courses')}</li>
            <li>{t('billing')}</li>
          </ul>
        </section>
      )}
      {isContent && (
        <>
          {route === 'fanVideo' && (
            <p>
              <Link href={routePath('fanProfile', locale)}>{labels.fanProfile}</Link>
            </p>
          )}
          <ContentLinks current={route} locale={locale} />
        </>
      )}
      <WhatNext current={route} locale={locale} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: pageJsonLd({
            locale,
            pathname: routePath(route, locale),
            title: labels[route],
            description: t('description', { section: labels[route] }),
            schema: routeSchema(route),
          }),
        }}
      />
    </main>
  );
}

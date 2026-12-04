import { DefaultTemplate } from '@payloadcms/next/templates';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { isEditor, isStaff } from '@/access';
import { DemoNotice } from '@/components/features/DemoNotice';
import { LocalDate } from '@/components/features/shop/local-date';
import { defaultLocale, isLocale } from '@/i18n/config';
import { env } from '@/lib/env';
import { adminCenterCopy } from '@/modules/admin-center/copy';
import { getBackupStatus } from '@/modules/admin-safety/backup';
import { getDashboardMetrics } from '@/modules/analytics/dashboard';

import { PinThread } from './PinThread';

import type { AdminViewServerProps } from 'payload';

export async function AdminDashboard(props: AdminViewServerProps) {
  const { req, visibleEntities } = props.initPageResult;
  if (!req.user || !isStaff(req.user)) notFound();
  const locale = isLocale(req.i18n.language) ? req.i18n.language : defaultLocale;
  const copy = adminCenterCopy[locale];
  const editor = isEditor(req.user);
  const [data, backup] = await Promise.all([
    getDashboardMetrics(req.payload, req.user, locale),
    getBackupStatus(req.payload, req.user),
  ]);
  const money = (currency: string, amount: number) =>
    new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount / 100);
  const churn = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
  const exportHref = '/api/analytics/report?format=csv';
  const format = (value: number) => new Intl.NumberFormat(locale).format(value);
  const stats = [
    [copy.fans7, data.newFans7],
    [copy.fans30, data.newFans30],
    [copy.dau, data.dau],
    [copy.wau, data.wau],
    [copy.vips, data.newVips],
    [copy.pending, data.pendingModeration],
    [copy.pendingUploads, data.pendingUploads],
    ...(data.courseSales === null ? [] : [[copy.sales, data.courseSales] as const]),
  ] as const;
  const actions = [
    ...(editor
      ? [
          [copy.article, '/admin/center/post'],
          [copy.news, '/admin/center/news'],
          [copy.event, '/admin/collections/events/create'],
          [copy.forum, `/${locale}/community?compose=1`],
          [copy.announcement, '/admin/collections/announcements/create'],
          [copy.contest, '/admin/collections/contests/create'],
          [copy.photos, '/admin/center/photos'],
          [copy.reels, '/admin/center/reels'],
        ]
      : []),
    [copy.uploads, '/admin/moderation'],
    [copy.pin, `/${locale}/community`],
  ];
  return (
    <DefaultTemplate {...props} req={req} visibleEntities={visibleEntities}>
      <main className="greywiese-admin-center" data-testid="admin-center">
        <DemoNotice locale={locale} />
        <header>
          <h1>{copy.title}</h1>
          <p>{copy.intro}</p>
          {editor && env.PAYMENTS_MODE === 'test' ? <p role="note">{copy.testPayments}</p> : null}
        </header>
        <section aria-label={copy.quick}>
          <h2>{copy.quick}</h2>
          <nav className="greywiese-admin-actions">
            {actions.map(([title, href]) => (
              <Link className="greywiese-admin-button" key={title} href={href ?? '/admin'}>
                {title}
              </Link>
            ))}
          </nav>
        </section>
        <dl className="greywiese-admin-stats">
          {stats.map(([title, count]) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{format(Number(count))}</dd>
            </div>
          ))}
        </dl>
        {data.mrr !== null ? (
          <section>
            <h2>{copy.mrr}</h2>
            {data.mrr.length ? (
              <dl>
                {data.mrr.map((row) => (
                  <div key={row.currency}>
                    <dt>{row.currency}</dt>
                    <dd>{money(row.currency, row.amount)}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p>{copy.empty}</p>
            )}
          </section>
        ) : null}
        {data.churn !== null ? (
          <section>
            <h2>{copy.churn}</h2>
            <p>{churn.format(data.churn)}</p>
          </section>
        ) : null}
        <section>
          <h2>{copy.threads}</h2>
          {data.topThreads.length ? (
            <ol>
              {data.topThreads.map((thread) => (
                <li key={thread.id}>
                  <Link href={`/${locale}/community/t/${thread.id}-discussion`}>
                    {thread.title}
                  </Link>{' '}
                  <span>{format(thread.count)}</span>
                  <PinThread id={thread.id} initial={thread.isPinned} locale={locale} />
                </li>
              ))}
            </ol>
          ) : (
            <p>{copy.empty}</p>
          )}
        </section>
        <section>
          <h2>{copy.top}</h2>
          {data.topContent.length ? (
            <ol>
              {data.topContent.map((row) => (
                <li key={row.path}>
                  {row.path} <span>{format(row.count)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p>{copy.empty}</p>
          )}
        </section>
        {editor ? (
          <section>
            <h2>{copy.stock}</h2>
            {data.lowStock.length ? (
              <ul>
                {data.lowStock.map((item) => (
                  <li key={item.id}>
                    <Link href={`/admin/collections/products/${item.id}`}>{item.title}</Link>{' '}
                    <span>{format(item.stock)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>{copy.empty}</p>
            )}
          </section>
        ) : null}
        {editor ? (
          <>
            <section>
              <h2>{copy.backup}</h2>
              <p>
                {backup?.status === 'completed' && backup.completedAt ? (
                  <LocalDate value={backup.completedAt} locale={locale} />
                ) : backup?.status === 'failed' ? (
                  copy.backupFailed
                ) : (
                  copy.backupUnknown
                )}
              </p>
            </section>
            <a className="greywiese-admin-button" href={exportHref}>
              {copy.export}
            </a>
          </>
        ) : null}
      </main>
    </DefaultTemplate>
  );
}

import { DefaultTemplate } from '@payloadcms/next/templates';
import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { isEditor, isStaff } from '@/access';
import { DemoNotice } from '@/components/features/DemoNotice';
import { QuestionQueue } from '@/components/features/questions/QuestionsTeaser';
import { LocalDate } from '@/components/ui/local-date';
import { defaultLocale, isLocale } from '@/i18n/config';
import { env } from '@/lib/env';
import { adminCenterCopy } from '@/modules/admin-center/copy';
import { getBackupStatus } from '@/modules/admin-safety/backup';
import { getDashboardMetrics } from '@/modules/analytics/dashboard';
import { getSitePolicy } from '@/modules/settings/runtime';

import styles from './EditorialDesk.module.css';
import { EditorialShortcuts } from './EditorialShortcuts';
import { PinThread } from './PinThread';

import type { AdminViewServerProps } from 'payload';

export async function AdminDashboard(props: AdminViewServerProps) {
  const { req, visibleEntities } = props.initPageResult;
  if (!req.user || !isStaff(req.user)) notFound();
  const locale = isLocale(req.i18n.language) ? req.i18n.language : defaultLocale;
  const copy = adminCenterCopy[locale];
  const editor = isEditor(req.user);
  const [data, backup, { features }] = await Promise.all([
    getDashboardMetrics(req.payload, req.user, locale),
    getBackupStatus(req.payload, req.user),
    getSitePolicy(),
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
  return (
    <DefaultTemplate {...props} req={req} visibleEntities={visibleEntities}>
      <main className={`greywiese-admin-center ${styles.dashboard}`} data-testid="admin-center">
        <DemoNotice locale={locale} />
        <header className={styles.masthead}>
          <h1>{editor ? copy.title : copy.moderation}</h1>
          <Link href={`/${locale}`} prefetch={false}>
            {copy.openSite} <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
        </header>
        <div className={styles.front}>
          <EditorialShortcuts editor={editor} locale={locale} features={features} />
          {editor && features.questions && <QuestionQueue locale={locale} />}
        </div>
        <h2>{copy.overview}</h2>
        {editor && env.PAYMENTS_MODE === 'test' ? <p role="note">{copy.testPayments}</p> : null}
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
        {features.forum && (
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
        )}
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

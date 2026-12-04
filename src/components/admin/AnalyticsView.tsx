/* eslint-disable jsx-a11y/no-noninteractive-tabindex -- Horizontal table regions need keyboard focus to scroll. */

import { DefaultTemplate } from '@payloadcms/next/templates';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { isEditor } from '@/access';
import { DemoNotice } from '@/components/features/DemoNotice';
import { defaultLocale, isLocale } from '@/i18n/config';
import { analyticsCopy } from '@/modules/analytics/copy';
import { getAnalyticsReport } from '@/modules/analytics/report';
import { reportQuerySchema, reportRange } from '@/modules/analytics/schema';

import styles from './AnalyticsView.module.css';

import type { Locale } from '@/i18n/config';
import type { AnalyticsRange, AnalyticsReport } from '@/modules/analytics/report';
import type { AdminViewServerProps, Payload } from 'payload';

function AnalyticsTables({ data, locale }: { data: AnalyticsReport; locale: Locale }) {
  const t = analyticsCopy(locale);
  const number = new Intl.NumberFormat(locale);
  const countryNames = new Intl.DisplayNames(locale, { type: 'region' });
  return (
    <>
      <section aria-labelledby="analytics-funnel">
        <h2 id="analytics-funnel">{t.funnel}</h2>
        <p>{t.funnelNote}</p>
        <dl className={styles.metrics}>
          {Object.entries(data.funnel).map(([key, value]) => (
            <div key={key}>
              <dt>{t[key as keyof typeof data.funnel]}</dt>
              <dd>{number.format(value)}</dd>
            </div>
          ))}
        </dl>
      </section>
      {!data.daily.length && <p role="status">{t.empty}</p>}
      <section aria-labelledby="analytics-daily">
        <h2 id="analytics-daily">{t.daily}</h2>
        <div className={styles.scroll} role="region" aria-label={t.daily} tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">{t.date}</th>
                <th scope="col">{t.locale}</th>
                <th scope="col">{t.count}</th>
              </tr>
            </thead>
            <tbody>
              {data.daily.map((row) => (
                <tr key={`${row.date}:${row.locale}`}>
                  <th scope="row">{row.date}</th>
                  <td>{row.locale}</td>
                  <td>{number.format(row.count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="analytics-paths">
        <h2 id="analytics-paths">{t.paths}</h2>
        <dl className={styles.rows}>
          {data.paths.map((row) => (
            <div key={`${row.path}:${row.locale}`}>
              <dt>{row.path}</dt>
              <dd>
                {row.locale}
                {' · '}
                {number.format(row.count)}
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-labelledby="analytics-sources">
        <h2 id="analytics-sources">{t.sources}</h2>
        <dl className={styles.rows}>
          {data.sources.map((row, index) => (
            <div key={index}>
              <dt>
                {[row.referrerHost || t.direct, row.utmSource, row.utmMedium, row.utmCampaign]
                  .filter(Boolean)
                  .join(' / ')}
              </dt>
              <dd>{number.format(row.count)}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-labelledby="analytics-countries">
        <h2 id="analytics-countries">{t.countries}</h2>
        <p>{t.countryNote}</p>
        <dl className={styles.rows}>
          {data.countries.map((row) => (
            <div key={`${row.country}:${row.locale}`}>
              <dt>
                {row.country ? countryNames.of(row.country) : t.unknownCountry}
                {' · '}
                {row.locale}
              </dt>
              <dd>{number.format(row.count)}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-labelledby="analytics-retention">
        <h2 id="analytics-retention">{t.retention}</h2>
        <p>{t.retentionNote}</p>
        <div className={styles.scroll} role="region" aria-label={t.retention} tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">{t.cohort}</th>
                <th scope="col">{t.size}</th>
                {Array.from({ length: 13 }, (_, i) => (
                  <th scope="col" key={i}>
                    {t.week} {i}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.cohorts.map((row) => (
                <tr key={row.week}>
                  <th scope="row">{row.week}</th>
                  <td>{number.format(row.size)}</td>
                  {row.weeks.map((value, i) => (
                    <td key={i}>{value === null ? '—' : number.format(value)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
async function AnalyticsData({
  payload,
  user,
  range,
  locale,
}: {
  payload: Payload;
  user: unknown;
  range: AnalyticsRange;
  locale: Locale;
}) {
  const copy = analyticsCopy(locale);
  let data: AnalyticsReport;
  try {
    data = await getAnalyticsReport(payload, user, range);
  } catch {
    return <p role="alert">{copy.error}</p>;
  }
  return <AnalyticsTables data={data} locale={locale} />;
}
export function AnalyticsView(props: AdminViewServerProps) {
  const { req, visibleEntities } = props.initPageResult;
  if (!isEditor(req.user)) notFound();
  const locale = isLocale(req.i18n.language) ? req.i18n.language : defaultLocale;
  const t = analyticsCopy(locale);
  const parsed = reportQuerySchema.safeParse(props.searchParams ?? {});
  const range = parsed.success ? reportRange(parsed.data) : null;
  const query = new URLSearchParams({
    locale,
    format: 'csv',
    ...(range
      ? {
          from: range.since.slice(0, 10),
          to: new Date(Date.parse(range.until) - 86400000).toISOString().slice(0, 10),
        }
      : {}),
  });
  return (
    <DefaultTemplate {...props} req={req} visibleEntities={visibleEntities}>
      <div className={styles.console}>
        <DemoNotice locale={locale} />
        <h1>{t.title}</h1>
        <p>{t.privacy}</p>
        <form action="/admin/analytics" method="get" className={styles.form}>
          <label>
            {t.from}
            <input type="date" name="from" defaultValue={range?.since.slice(0, 10)} required />
          </label>
          <label>
            {t.to}
            <input
              type="date"
              name="to"
              defaultValue={
                range
                  ? new Date(Date.parse(range.until) - 86400000).toISOString().slice(0, 10)
                  : undefined
              }
              required
            />
          </label>
          <button type="submit">{t.apply}</button>
          {range && <a href={`/api/analytics/report?${query}`}>{t.csv}</a>}
        </form>
        {range ? (
          <Suspense fallback={<p role="status">{t.loading}</p>}>
            <AnalyticsData payload={req.payload} user={req.user} range={range} locale={locale} />
          </Suspense>
        ) : (
          <p role="alert">{t.invalidRange}</p>
        )}
      </div>
    </DefaultTemplate>
  );
}

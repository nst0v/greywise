import 'server-only';

import { csvCell } from '@/modules/shop/exports';

import { analyticsCopy } from './copy';

import type { AnalyticsReport } from './report';
import type { Locale } from '@/i18n/config';

export function analyticsCsv(report: AnalyticsReport, locale: Locale) {
  const t = analyticsCopy(locale);
  const rows: unknown[][] = [
    [
      t.section,
      t.date,
      t.locale,
      t.path,
      t.referrerHost,
      t.utmSource,
      t.utmMedium,
      t.utmCampaign,
      t.country,
      t.metric,
      t.count,
    ],
  ];
  const funnelLabels = {
    visits: t.visits,
    registrations: t.registrations,
    vipPurchases: t.vipPurchases,
    coursePurchases: t.coursePurchases,
  };
  for (const [metric, value] of Object.entries(report.funnel))
    rows.push([
      t.funnel,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      funnelLabels[metric as keyof typeof report.funnel],
      value,
    ]);
  for (const row of report.daily)
    rows.push([t.daily, row.date, row.locale, '', '', '', '', '', '', t.count, row.count]);
  for (const row of report.paths)
    rows.push([t.paths, '', row.locale, row.path, '', '', '', '', '', t.count, row.count]);
  for (const row of report.sources)
    rows.push([
      t.sources,
      '',
      '',
      '',
      row.referrerHost,
      row.utmSource,
      row.utmMedium,
      row.utmCampaign,
      '',
      t.count,
      row.count,
    ]);
  for (const row of report.countries)
    rows.push([
      t.countries,
      '',
      row.locale,
      '',
      '',
      '',
      '',
      '',
      row.country || t.unknownCountry,
      t.count,
      row.count,
    ]);
  for (const row of report.cohorts) {
    rows.push([t.retention, row.week, '', '', '', '', '', '', '', t.size, row.size]);
    row.weeks.forEach((value, index) =>
      rows.push([
        t.retention,
        row.week,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        `${t.week} ${index}`,
        value ?? '',
      ]),
    );
  }
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

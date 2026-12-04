import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { isEditor } from '@/access';

import type { Payload } from 'payload';

const count = z.coerce.number().int().nonnegative();
const funnelRow = z.object({
  visits: count,
  registrations: count,
  vip_purchases: count,
  course_purchases: count,
});
const dailyRow = z.object({ date: z.string(), locale: z.enum(['ru', 'uk']), count });
const pathRow = z.object({ path: z.string(), locale: z.enum(['ru', 'uk']), count });
const sourceRow = z.object({
  referrerHost: z.string(),
  utmSource: z.string(),
  utmMedium: z.string(),
  utmCampaign: z.string(),
  count,
});
const countryRow = z.object({ country: z.string(), locale: z.enum(['ru', 'uk']), count });
const cohortRow = z.object({
  week: z.string(),
  size: count,
  age: z.coerce.number().int().nonnegative().nullable(),
  retained: count,
});

export class AnalyticsAccessError extends Error {}
export type AnalyticsRange = { since: string; until: string };
export type RetentionCohort = { week: string; size: number; weeks: (number | null)[] };
export function retentionCohorts(rows: z.infer<typeof cohortRow>[], until: string) {
  const cohorts = new Map<string, RetentionCohort>();
  for (const row of rows) {
    let cohort = cohorts.get(row.week);
    if (!cohort) {
      const weeks = Array.from({ length: 13 }, (_, index) =>
        Date.parse(`${row.week}T00:00:00.000Z`) + index * 7 * 86400000 < Date.parse(until)
          ? 0
          : null,
      );
      cohort = { week: row.week, size: row.size, weeks };
      cohorts.set(row.week, cohort);
    }
    if (row.age !== null && row.age < 13) cohort.weeks[row.age] = row.retained;
  }
  return [...cohorts.values()];
}

export async function getAnalyticsReport(payload: Payload, user: unknown, range: AnalyticsRange) {
  if (!isEditor(user)) throw new AnalyticsAccessError();
  const { since, until } = range;
  const db = payload.db.drizzle;
  const [funnel, daily, paths, sources, countries, cohorts] = await Promise.all([
    db.execute(sql`
      SELECT count(*) AS visits,
        count(*) FILTER (WHERE registered_at >= first_seen AND registered_at < ${until}) AS registrations,
        count(*) FILTER (WHERE registered_at >= first_seen AND vip_at >= registered_at AND vip_at < ${until}) AS vip_purchases,
        count(*) FILTER (WHERE registered_at >= first_seen AND course_at >= registered_at AND course_at < ${until}) AS course_purchases
      FROM analytics_visitors WHERE first_seen >= ${since} AND first_seen < ${until}
    `),
    db.execute(sql`SELECT date::date::text AS date, locale, sum(count) AS count FROM page_views
      WHERE date >= ${since} AND date < ${until} GROUP BY date,locale ORDER BY date,locale`),
    db.execute(sql`SELECT path,locale,sum(count) AS count FROM page_views WHERE date >= ${since} AND date < ${until}
      GROUP BY path,locale ORDER BY sum(count) DESC,path LIMIT 20`),
    db.execute(sql`SELECT referrer_host AS "referrerHost", utm_source AS "utmSource", utm_medium AS "utmMedium", utm_campaign AS "utmCampaign", sum(count) AS count
      FROM page_views WHERE date >= ${since} AND date < ${until} GROUP BY referrer_host,utm_source,utm_medium,utm_campaign
      ORDER BY sum(count) DESC,referrer_host,utm_source LIMIT 20`),
    db.execute(sql`SELECT country,locale,count(DISTINCT visitor_hash) AS count FROM analytics_days
      WHERE date >= ${since} AND date < ${until} GROUP BY country,locale ORDER BY count(DISTINCT visitor_hash) DESC,country,locale LIMIT 20`),
    db.execute(sql`
      WITH visitors AS (
        SELECT visitor_hash, date_trunc('week',first_seen AT TIME ZONE 'UTC') AS week
        FROM analytics_visitors WHERE first_seen >= ${since} AND first_seen < ${until}
      ), sizes AS (SELECT week,count(*) AS size FROM visitors GROUP BY week)
      SELECT v.week::date::text AS week, s.size,
        floor(extract(epoch FROM (date_trunc('week',d.date AT TIME ZONE 'UTC')-v.week))/604800)::int AS age,
        count(DISTINCT d.visitor_hash) AS retained
      FROM visitors v JOIN sizes s ON s.week=v.week
      LEFT JOIN analytics_days d ON d.visitor_hash=v.visitor_hash AND d.date >= ${since} AND d.date < ${until}
      GROUP BY v.week,s.size,age ORDER BY v.week,age
    `),
  ]);
  const measuredFunnel = funnelRow.parse(funnel.rows[0]);
  return {
    period: range,
    funnel: {
      visits: measuredFunnel.visits,
      registrations: measuredFunnel.registrations,
      vipPurchases: measuredFunnel.vip_purchases,
      coursePurchases: measuredFunnel.course_purchases,
    },
    daily: z.array(dailyRow).parse(daily.rows),
    paths: z.array(pathRow).parse(paths.rows),
    sources: z.array(sourceRow).parse(sources.rows),
    countries: z.array(countryRow).parse(countries.rows),
    cohorts: retentionCohorts(z.array(cohortRow).parse(cohorts.rows), until),
  };
}
export type AnalyticsReport = Awaited<ReturnType<typeof getAnalyticsReport>>;

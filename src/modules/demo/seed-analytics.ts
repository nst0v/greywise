import 'server-only';

import { createHash } from 'node:crypto';

import pg from 'pg';

import { env } from '@/lib/env';
import { analyticsHash } from '@/modules/analytics/storage';

import { at, day, demoDate } from './writer';

import type { DemoAccounts } from './seed-accounts';

export async function seedAnalytics(accounts: DemoAccounts, batch: string, now: number) {
  const client = new pg.Client({ connectionString: env.DATABASE_URI });
  await client.connect();
  try {
    await client.query('BEGIN');
    const visitors: Record<string, unknown>[] = [];
    const days: Record<string, unknown>[] = [];
    for (let index = 0; index < 1800; index++) {
      const fan = accounts.fans[index];
      const firstSeen = fan
        ? demoDate(Date.parse(fan.createdAt), 0.02)
        : demoDate(now, 0.05 + 59 * (1 - ((index - 300) / 1499) ** 0.65));
      const visitorHash = createHash('sha256')
        .update(`demo:${batch}:visitor:${index}`)
        .digest('hex');
      visitors.push({
        visitor_hash: visitorHash,
        account_hash: fan ? analyticsHash('account', fan.id) : null,
        first_seen: firstSeen,
        last_seen:
          fan?.lastSeenAt ??
          demoDate(now, Math.min((index % 5) / 2, (now - Date.parse(firstSeen)) / day / 2)),
        registered_at: fan?.createdAt ?? null,
        vip_at: fan && index < 25 ? demoDate(now, 8 + (index % 12)) : null,
        course_at: fan && index < 8 ? demoDate(now, 6) : null,
      });
      const firstDay = new Date(firstSeen).setUTCHours(0, 0, 0, 0);
      for (let date = firstDay; date <= now; date += day) {
        const age = Math.floor((date - firstDay) / day);
        if (age > 0 && (age + index) % 7 !== 0) continue;
        days.push({
          visitor_hash: visitorHash,
          date: new Date(date).toISOString(),
          locale: fan?.locale ?? (index % 5 < 3 ? 'ru' : 'uk'),
          country: at(['UA', 'RU', 'UA', 'PL', 'DE'], index),
        });
      }
    }
    await client.query(
      `INSERT INTO analytics_visitors (demo,visitor_hash,account_hash,first_seen,last_seen,registered_at,vip_at,course_at) SELECT true,visitor_hash,account_hash,first_seen,last_seen,registered_at,vip_at,course_at FROM jsonb_to_recordset($1::jsonb) AS x(visitor_hash text,account_hash text,first_seen timestamptz,last_seen timestamptz,registered_at timestamptz,vip_at timestamptz,course_at timestamptz)`,
      [JSON.stringify(visitors)],
    );
    await client.query(
      `INSERT INTO analytics_days (demo,visitor_hash,date,locale,country) SELECT true,visitor_hash,date,locale::enum_analytics_days_locale,country FROM jsonb_to_recordset($1::jsonb) AS x(visitor_hash text,date timestamptz,locale text,country text)`,
      [JSON.stringify(days)],
    );
    for (let daysAgo = 59; daysAgo >= 0; daysAgo--)
      for (const locale of ['ru', 'uk'] as const)
        for (const [pathIndex, path] of [
          '',
          'music',
          'watch',
          'journal',
          'courses',
          'community',
          'fans',
          'shop',
          'vip',
        ].entries()) {
          const date = new Date(now - daysAgo * day);
          date.setUTCHours(0, 0, 0, 0);
          const growth = 20 + (59 - daysAgo) * 3;
          const weekend = [0, 6].includes(date.getUTCDay()) ? 1.18 : 1;
          const count = Math.floor(
            ((growth + ((pathIndex * 7 + daysAgo * 11) % 23)) *
              weekend *
              (locale === 'ru' ? 0.6 : 0.4)) /
              (1 + pathIndex * 0.25),
          );
          await client.query(
            `INSERT INTO page_views (demo,date,path,locale,referrer_host,utm_source,utm_medium,utm_campaign,count) VALUES (true,$1,$2,$3,'instagram.com','instagram','bio',$4,$5)`,
            [
              date.toISOString(),
              `/${locale}${path ? `/${path}` : ''}`,
              locale,
              `demo-${batch}`,
              count,
            ],
          );
        }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

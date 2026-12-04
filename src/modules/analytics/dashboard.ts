import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { isEditor, isStaff } from '@/access';

import { AnalyticsAccessError } from './report';
import { utcDay } from './schema';

import type { Locale, Currency } from '@/i18n/config';
import type { User } from '@/payload-types';
import type { Payload } from 'payload';

export type DashboardMetrics = {
  newFans7: number;
  newFans30: number;
  dau: number;
  wau: number;
  newVips: number;
  mrr: { currency: Currency; amount: number }[] | null;
  churn: number | null;
  topThreads: { id: number; title: string; count: number; isPinned: boolean }[];
  pendingModeration: number;
  pendingUploads: number;
  topContent: { path: string; count: number }[];
  lowStock: { id: number; title: string; stock: number }[];
  courseSales: number | null;
};
const count = z.coerce.number().int().nonnegative();
const totalsRow = z.object({
  newFans7: count,
  newFans30: count,
  dau: count,
  wau: count,
  newVips: count,
  pendingModeration: count,
  pendingUploads: count,
});

export async function getDashboardMetrics(
  payload: Payload,
  user: User,
  locale: Locale,
  now = Date.now(),
): Promise<DashboardMetrics> {
  if (!isStaff(user)) throw new AnalyticsAccessError();
  const instant = new Date(now).toISOString();
  const seven = new Date(now - 7 * 86400000).toISOString();
  const thirty = new Date(now - 30 * 86400000).toISOString();
  const db = payload.db.drizzle;
  const [totals, threads, content, stock] = await Promise.all([
    db.execute(sql`SELECT
      (SELECT count(*) FROM users u WHERE u.created_at>=${seven} AND u.created_at<=${instant} AND u.deleted_at IS NULL AND u.anonymized_at IS NULL
        AND EXISTS (SELECT 1 FROM users_roles r WHERE r.parent_id=u.id AND r.value IN ('fan','vip'))) AS "newFans7",
      (SELECT count(*) FROM users u WHERE u.created_at>=${thirty} AND u.created_at<=${instant} AND u.deleted_at IS NULL AND u.anonymized_at IS NULL
        AND EXISTS (SELECT 1 FROM users_roles r WHERE r.parent_id=u.id AND r.value IN ('fan','vip'))) AS "newFans30",
      (SELECT count(DISTINCT visitor_hash) FROM analytics_days WHERE date>=${utcDay(now)} AND date<=${instant}) AS dau,
      (SELECT count(DISTINCT visitor_hash) FROM analytics_days WHERE date>=${utcDay(now - 6 * 86400000)} AND date<=${instant}) AS wau,
      (SELECT count(DISTINCT s.user_id) FROM subscriptions s WHERE s.created_at>=${thirty} AND s.created_at<=${instant} AND ((s.current_period_end>${instant} AND s.status IN ('active','canceled')) OR (s.status='pastDue' AND s.grace_ends_at>${instant})) AND EXISTS (SELECT 1 FROM payments p WHERE p.subscription_id=s.id AND p.status='succeeded')) AS "newVips",
      ((SELECT count(*) FROM reports WHERE status IN ('pending','reviewing')) +
       (SELECT count(*) FROM threads WHERE status='pending' AND deleted_at IS NULL) +
       (SELECT count(*) FROM posts_forum WHERE status='pending' AND deleted_at IS NULL)) AS "pendingModeration",
      (SELECT count(*) FROM fan_uploads WHERE status='pending' AND deleted_at IS NULL) AS "pendingUploads"
    `),
    db.execute(sql`SELECT t.id,t.title,t.is_pinned AS "isPinned",count(p.id) AS count FROM threads t
      LEFT JOIN posts_forum p ON p.thread_id=t.id AND p.status='visible' AND p.deleted_at IS NULL AND p.created_at>=${seven} AND p.created_at<=${instant}
      WHERE t.status='visible' AND t.deleted_at IS NULL AND ((t.created_at>=${seven} AND t.created_at<=${instant}) OR p.id IS NOT NULL)
      GROUP BY t.id,t.title,t.is_pinned ORDER BY count(p.id) DESC,t.id DESC LIMIT 5`),
    db.execute(sql`SELECT path,sum(count) AS count FROM page_views WHERE date>=${seven} AND date<=${instant} AND path NOT LIKE '/go/%'
      GROUP BY path ORDER BY sum(count) DESC,path LIMIT 5`),
    db.execute(sql`SELECT p.id,l.title,greatest(0,sum(v.stock-v.reserved)) AS stock
      FROM products p JOIN products_locales l ON l._parent_id=p.id AND l._locale=${locale}
      JOIN products_variants v ON v._parent_id=p.id WHERE p.deleted_at IS NULL AND p.is_active=true
      GROUP BY p.id,l.title HAVING sum(v.stock-v.reserved)<=5 ORDER BY sum(v.stock-v.reserved),p.id LIMIT 5`),
  ]);
  const common = {
    ...totalsRow.parse(totals.rows[0]),
    topThreads: z
      .array(z.object({ id: z.number(), title: z.string(), count, isPinned: z.boolean() }))
      .parse(threads.rows),
    topContent: z.array(z.object({ path: z.string(), count })).parse(content.rows),
    lowStock: z
      .array(z.object({ id: z.number(), title: z.string(), stock: count }))
      .parse(stock.rows),
  };
  if (!isEditor(user)) return { ...common, mrr: null, churn: null, courseSales: null };
  const [revenue, churn, sales] = await Promise.all([
    db.execute(sql`SELECT currency,round(sum(CASE WHEN interval='year' THEN amount::numeric/12 ELSE amount END)) AS amount
      FROM subscriptions WHERE status IN ('active','pastDue') AND cancel_at_period_end=false AND current_period_end>${instant}
      GROUP BY currency ORDER BY currency`),
    db.execute(sql`WITH base AS (
      SELECT DISTINCT s.user_id FROM subscriptions s WHERE s.created_at<${thirty} AND s.current_period_end>=${thirty}
        AND EXISTS (SELECT 1 FROM payments p WHERE p.subscription_id=s.id AND p.status='succeeded' AND coalesce(p.paid_at,p.created_at)<${thirty})
    ), lost AS (
      SELECT DISTINCT s.user_id FROM subscriptions s JOIN base b ON b.user_id=s.user_id
      WHERE s.current_period_end>=${thirty} AND s.current_period_end<=${instant} AND s.status IN ('expired','canceled')
        AND NOT EXISTS (SELECT 1 FROM subscriptions a WHERE a.user_id=s.user_id AND a.current_period_end>${instant} AND a.status IN ('active','canceled','pastDue'))
    ) SELECT (SELECT count(*) FROM base) AS base,(SELECT count(*) FROM lost) AS lost`),
    db.execute(
      sql`SELECT count(*) AS count FROM payments WHERE status='succeeded' AND course_id IS NOT NULL AND paid_at>=${thirty} AND paid_at<=${instant}`,
    ),
  ]);
  const churnData = z.object({ base: count, lost: count }).parse(churn.rows[0]);
  return {
    ...common,
    mrr: z
      .array(z.object({ currency: z.enum(['EUR', 'RUB', 'UAH']), amount: count }))
      .parse(revenue.rows),
    churn: churnData.base ? churnData.lost / churnData.base : 0,
    courseSales: z.object({ count }).parse(sales.rows[0]).count,
  };
}

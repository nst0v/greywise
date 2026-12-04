import 'server-only';

import { createHmac } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { env } from '@/lib/env';

import { referrerHost, retentionDays, utcDay, visitSchema } from './schema';

import type { VisitInput } from './schema';
import type { User } from '@/payload-types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';

export const analyticsHash = (kind: 'visitor' | 'account', value: string | number) =>
  createHmac('sha256', env.PAYLOAD_SECRET).update(`analytics:${kind}:${value}`).digest('hex');

export async function recordVisit(
  payload: Payload,
  input: VisitInput,
  token: string,
  user: User | null,
  country = '',
  now = Date.now(),
) {
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Analytics transaction unavailable');
  try {
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new Error('Analytics transaction unavailable');
    const db = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
    const visitor = analyticsHash('visitor', token);
    const date = utcDay(now);
    const instant = new Date(now).toISOString();
    await db.execute(sql`
      INSERT INTO analytics_visitors (visitor_hash, first_seen, last_seen)
      VALUES (${visitor}, ${instant}, ${instant})
      ON CONFLICT (visitor_hash) DO UPDATE SET last_seen=${instant}, updated_at=now()
    `);
    if (user && !user.bannedAt && !user.deletedAt && !user.anonymizedAt) {
      const account = analyticsHash('account', user.id);
      // Lock the account key as well as the visitor: two devices must not double-count registration.
      await db.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${account}))`);
      await db.execute(sql`
        UPDATE analytics_visitors SET account_hash=${account},
          registered_at=CASE WHEN ${user.createdAt}::timestamptz >= first_seen
            THEN coalesce(registered_at, ${user.createdAt}::timestamptz) ELSE registered_at END,
          updated_at=now()
        WHERE visitor_hash=${visitor} AND (account_hash IS NULL OR account_hash=${account})
          AND NOT EXISTS (SELECT 1 FROM analytics_visitors WHERE account_hash=${account} AND visitor_hash<>${visitor})
      `);
    }
    await db.execute(sql`
      INSERT INTO analytics_days (visitor_hash, date, locale, country)
      VALUES (${visitor}, ${date}, ${input.locale}, ${country})
      ON CONFLICT (visitor_hash, date, locale) DO NOTHING
    `);
    await recordPageView(db, input, now);
    await payload.db.commitTransaction(transactionID);
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}

export async function recordPageView(
  db: Pick<PostgresAdapter['drizzle'], 'execute'>,
  rawInput: VisitInput,
  now = Date.now(),
) {
  const input = visitSchema.parse(rawInput);
  await db.execute(sql`
    INSERT INTO page_views (date, path, locale, referrer_host, utm_source, utm_medium, utm_campaign, count)
    VALUES (${utcDay(now)}, ${input.path}, ${input.locale}, ${referrerHost(input.referrer)},
      ${input.utmSource}, ${input.utmMedium}, ${input.utmCampaign}, 1)
    ON CONFLICT (date, path, locale, referrer_host, utm_source, utm_medium, utm_campaign)
    DO UPDATE SET count=coalesce(page_views.count,0)+1, updated_at=now()
  `);
}

export async function recordPaidConversion(payload: Payload, paymentId: number) {
  // Payment records, never browser event names, prove a successful purchase.
  const payment = await payload.db.drizzle.execute(
    sql`SELECT user_id FROM payments WHERE id=${paymentId} AND status='succeeded'`,
  );
  const row = z.object({ user_id: z.number().int().positive() }).safeParse(payment.rows[0]);
  if (row.success) await recordAccountConversions(payload, row.data.user_id);
}
async function recordAccountConversions(payload: Payload, userId: number) {
  const accountHash = analyticsHash('account', userId);
  await payload.db.drizzle.execute(sql`
    UPDATE analytics_visitors v SET vip_at=least(v.vip_at,p.vip_at), course_at=least(v.course_at,p.course_at), updated_at=now()
    FROM (SELECT min(coalesce(paid_at,updated_at)) FILTER (WHERE subscription_id IS NOT NULL) AS vip_at,
      min(coalesce(paid_at,updated_at)) FILTER (WHERE course_id IS NOT NULL) AS course_at
      FROM payments WHERE user_id=${userId} AND status='succeeded') p
    WHERE v.account_hash=${accountHash}
  `);
}
export async function recordRegistration(
  payload: Payload,
  userId: number,
  visitorHash: string,
  createdAt: string,
) {
  const accountHash = analyticsHash('account', userId);
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Analytics transaction unavailable');
  try {
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new Error('Analytics transaction unavailable');
    const db = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
    await db.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${accountHash}))`);
    await db.execute(sql`UPDATE analytics_visitors SET account_hash=${accountHash},registered_at=coalesce(registered_at,${createdAt}::timestamptz),updated_at=now()
      WHERE visitor_hash=${visitorHash} AND first_seen<=${createdAt} AND (account_hash IS NULL OR account_hash=${accountHash})
        AND NOT EXISTS (SELECT 1 FROM analytics_visitors WHERE account_hash=${accountHash} AND visitor_hash<>${visitorHash})`);
    await payload.db.commitTransaction(transactionID);
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
  // A payment job may run before this registration job; reconcile that ordering here.
  await recordAccountConversions(payload, userId);
}

export async function purgeAnalytics(payload: Payload, now = Date.now()) {
  const cutoff = new Date(now - retentionDays * 86_400_000).toISOString();
  await payload.db.drizzle.execute(sql`DELETE FROM analytics_days WHERE date < ${cutoff}`);
  await payload.db.drizzle.execute(sql`DELETE FROM analytics_visitors WHERE last_seen < ${cutoff}`);
  let after = 0;
  for (;;) {
    const result = await payload.db.drizzle.execute(
      sql`SELECT id FROM users WHERE anonymized_at IS NOT NULL AND id>${after} ORDER BY id LIMIT 500`,
    );
    const users = z.array(z.object({ id: z.number().int().positive() })).parse(result.rows);
    if (!users.length) break;
    const accounts = sql.join(
      users.map((user) => sql`${analyticsHash('account', user.id)}`),
      sql`, `,
    );
    await payload.db.drizzle.execute(
      sql`DELETE FROM analytics_days WHERE visitor_hash IN (SELECT visitor_hash FROM analytics_visitors WHERE account_hash IN (${accounts}))`,
    );
    await payload.db.drizzle.execute(
      sql`DELETE FROM analytics_visitors WHERE account_hash IN (${accounts})`,
    );
    after = users[users.length - 1]?.id ?? after;
  }
}

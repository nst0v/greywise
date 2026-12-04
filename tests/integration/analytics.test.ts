import { randomInt, randomUUID } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getDashboardMetrics } from '@/modules/analytics/dashboard';
import { handleAnalyticsVisit, revokeAnalytics } from '@/modules/analytics/http';
import { getAnalyticsReport } from '@/modules/analytics/report';
import {
  analyticsConsentCookie,
  analyticsCookie,
  utcDay,
  visitSchema,
} from '@/modules/analytics/schema';
import { resolveShortLink } from '@/modules/analytics/short-links';
import {
  analyticsHash,
  purgeAnalytics,
  recordPaidConversion,
  recordVisit,
} from '@/modules/analytics/storage';
import { analyticsConsentValue } from '@/modules/legal/analytics-consent';
import { userFactory } from '@/testing/factories/identity';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
let admin: User;
const tokens = Array.from({ length: 6 }, () => randomUUID());
const prefix = `analytics-fixture-${randomUUID()}`;
const path = `/ru/${prefix}`;
const fixtureHost = `${prefix}.invalid`;
const hashes = tokens.map((token) => analyticsHash('visitor', token));
const range = { since: '2040-01-02T00:00:00.000Z', until: '2040-01-16T00:00:00.000Z' };
const day1 = Date.parse('2040-01-02T12:00:00.000Z');
const day2 = Date.parse('2040-01-09T12:00:00.000Z');
const input = visitSchema.parse({
  path,
  locale: 'ru',
  utmSource: 'instagram',
  utmMedium: 'bio',
  utmCampaign: 'fixture',
  referrer: `https://${fixtureHost}/private?email=not-stored`,
});
let linkId: number | undefined;
let courseId: number | undefined;
let paymentId: number | undefined;
let fixtureUserId: number | undefined;

beforeAll(async () => {
  payload = await getPayloadClient();
  const found = await payload.find({
    collection: 'users',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { roles: { contains: 'admin' } },
  });
  const user = found.docs[0];
  if (!user) throw new Error('Run pnpm db:migrate and pnpm db:seed before integration tests.');
  admin = user;
}, 30000);
afterAll(async () => {
  if (!payload) return;
  await payload.db.drizzle.execute(
    sql`DELETE FROM analytics_days WHERE visitor_hash IN (${sql.join(
      hashes.map((hash) => sql`${hash}`),
      sql`,`,
    )})`,
  );
  await payload.db.drizzle.execute(
    sql`DELETE FROM analytics_visitors WHERE visitor_hash IN (${sql.join(
      hashes.map((hash) => sql`${hash}`),
      sql`,`,
    )})`,
  );
  await payload.db.drizzle.execute(sql`DELETE FROM page_views WHERE referrer_host=${fixtureHost}`);
  if (linkId) await payload.delete({ collection: 'shortLinks', id: linkId, overrideAccess: true });
  if (paymentId)
    await payload.delete({ collection: 'payments', id: paymentId, overrideAccess: true });
  if (courseId) await payload.delete({ collection: 'courses', id: courseId, overrideAccess: true });
  if (fixtureUserId)
    await payload.delete({ collection: 'users', id: fixtureUserId, overrideAccess: true });
  await payload.destroy();
}, 30000);

describe('persisted artist analytics', () => {
  it('matches a seeded visit → registration → VIP/course funnel and weekly cohorts exactly', async () => {
    const [one, two, three, four] = tokens;
    if (!one || !two || !three || !four) throw new Error('Missing fixture token');
    await recordVisit(payload, input, one, null, 'UA', day1);
    await recordVisit(payload, input, two, null, 'UA', day1);
    await recordVisit(payload, input, three, null, '', day2);
    await recordVisit(payload, { ...input, locale: 'uk' }, four, null, 'UA', day2);
    await recordVisit(payload, input, one, null, 'UA', day2);
    await recordVisit(payload, input, one, null, 'UA', day2);
    await payload.db.drizzle.execute(
      sql`UPDATE analytics_visitors SET registered_at='2040-01-03T00:00:00Z',vip_at='2040-01-04T00:00:00Z',course_at='2040-01-05T00:00:00Z' WHERE visitor_hash=${hashes[0]}`,
    );
    await payload.db.drizzle.execute(
      sql`UPDATE analytics_visitors SET registered_at='2040-01-03T00:00:00Z' WHERE visitor_hash=${hashes[1]}`,
    );
    await payload.db.drizzle.execute(
      sql`UPDATE analytics_visitors SET registered_at='2040-01-10T00:00:00Z',course_at='2040-01-11T00:00:00Z' WHERE visitor_hash=${hashes[2]}`,
    );
    const report = await getAnalyticsReport(payload, { ...admin, roles: ['artist'] }, range);
    expect(report.funnel).toEqual({
      visits: 4,
      registrations: 3,
      vipPurchases: 1,
      coursePurchases: 2,
    });
    expect(report.daily).toEqual([
      { date: '2040-01-02', locale: 'ru', count: 2 },
      { date: '2040-01-09', locale: 'ru', count: 3 },
      { date: '2040-01-09', locale: 'uk', count: 1 },
    ]);
    expect(report.sources).toEqual([
      {
        referrerHost: fixtureHost,
        utmSource: 'instagram',
        utmMedium: 'bio',
        utmCampaign: '',
        count: 6,
      },
    ]);
    expect(
      report.cohorts.map((cohort) => ({
        week: cohort.week,
        size: cohort.size,
        weeks: cohort.weeks.slice(0, 3),
      })),
    ).toEqual([
      { week: '2040-01-02', size: 2, weeks: [2, 1, null] },
      { week: '2040-01-09', size: 2, weeks: [2, null, null] },
    ]);
    expect(report.countries).toEqual([
      { country: 'UA', locale: 'ru', count: 2 },
      { country: '', locale: 'ru', count: 1 },
      { country: 'UA', locale: 'uk', count: 1 },
    ]);
    const moderator = { ...admin, roles: ['moderator'] } satisfies User;
    await expect(getAnalyticsReport(payload, moderator, range)).rejects.toThrow();
    await expect(getAnalyticsReport(payload, null, range)).rejects.toThrow();
    const dashboard = await getDashboardMetrics(payload, moderator, 'ru', day2);
    expect(dashboard).toMatchObject({ dau: 3, wau: 3, mrr: null, churn: null, courseSales: null });
  }, 30000);

  it('records paid conversion from a real successful payment and never trusts a browser event', async () => {
    const token = tokens[4];
    if (!token) throw new Error('Missing fixture token');
    const started = Date.now();
    await recordVisit(payload, input, token, null, '', started);
    const user = await payload.create({
      req: {
        headers: new Headers({
          cookie: `${analyticsCookie}=${token}; ${analyticsConsentCookie}=${encodeURIComponent(analyticsConsentValue(true))}`,
        }),
      },
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      context: { skipPasswordBreachCheck: true },
      data: { ...userFactory('ru', randomInt(10000000, 90000000)), _verified: false },
    });
    fixtureUserId = user.id;
    const now = Date.now();
    const createdAt = user.createdAt;
    const queued = await payload.find({
      collection: 'payload-jobs',
      overrideAccess: true,
      depth: 0,
      limit: 100,
      where: {
        taskSlug: { equals: 'analytics-conversion' },
        createdAt: { greater_than_equal: new Date(started).toISOString() },
      },
    });
    const registration = queued.docs.filter(
      (job) =>
        job.input && typeof job.input === 'object' && Reflect.get(job.input, 'userId') === user.id,
    );
    expect(registration).toHaveLength(1);
    for (const job of registration)
      await payload.jobs.runByID({ id: job.id, overrideAccess: true });
    const registered = await payload.db.drizzle.execute(
      sql`SELECT registered_at::text FROM analytics_visitors WHERE visitor_hash=${hashes[4]}`,
    );
    const registeredRow = registered.rows[0] as Record<string, string> | undefined;
    expect(Date.parse(registeredRow?.registered_at ?? '')).toBe(Date.parse(createdAt));
    const course = await payload.create({
      collection: 'courses',
      overrideAccess: true,
      locale: 'ru',
      data: {
        title: 'Пробный курс статистики',
        slug: prefix,
        status: 'available',
        singleLanguage: true,
        _status: 'draft',
      },
    });
    courseId = course.id;
    const payment = await payload.create({
      collection: 'payments',
      overrideAccess: true,
      data: {
        user: user.id,
        course: course.id,
        provider: 'fake',
        idempotencyKey: prefix,
        status: 'pending',
        amount: 1200,
        currency: 'EUR',
      },
    });
    paymentId = payment.id;
    await recordPaidConversion(payload, payment.id);
    const before = await payload.db.drizzle.execute(
      sql`SELECT course_at FROM analytics_visitors WHERE visitor_hash=${hashes[4]}`,
    );
    expect(before.rows[0]).toMatchObject({ course_at: null });
    const paidAt = new Date(now + 1000).toISOString();
    await payload.update({
      collection: 'payments',
      id: payment.id,
      overrideAccess: true,
      data: { status: 'succeeded', paidAt },
    });
    await recordPaidConversion(payload, payment.id);
    await recordPaidConversion(payload, payment.id);
    const after = await payload.db.drizzle.execute(
      sql`SELECT registered_at::text,course_at::text FROM analytics_visitors WHERE visitor_hash=${hashes[4]}`,
    );
    const row = after.rows[0] as Record<string, string> | undefined;
    expect(Date.parse(row?.registered_at ?? '')).toBe(Date.parse(createdAt));
    expect(Date.parse(row?.course_at ?? '')).toBe(Date.parse(paidAt));
    await payload.db.drizzle.execute(sql`UPDATE users SET anonymized_at=now() WHERE id=${user.id}`);
    await purgeAnalytics(payload);
    expect(
      (
        await payload.db.drizzle.execute(
          sql`SELECT id FROM analytics_visitors WHERE visitor_hash=${hashes[4]}`,
        )
      ).rows,
    ).toHaveLength(0);
    expect(
      (
        await payload.db.drizzle.execute(
          sql`SELECT id FROM analytics_days WHERE visitor_hash=${hashes[4]}`,
        )
      ).rows,
    ).toHaveLength(0);
  }, 30000);

  it('does not track before consent, rejects cross-origin writes, and erases the pseudonym on withdrawal', async () => {
    const origin = new URL(env.NEXT_PUBLIC_SITE_URL).origin;
    const request = (headers: Record<string, string>) =>
      new Request(`${origin}/api/analytics/visit`, {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json', ...headers },
        body: JSON.stringify(input),
      });
    expect((await handleAnalyticsVisit(request({}))).status).toBe(204);
    expect(
      (await handleAnalyticsVisit(request({ origin: 'https://outside.invalid' }))).status,
    ).toBe(403);
    const token = tokens[5];
    if (!token) throw new Error('Missing fixture token');
    await recordVisit(payload, input, token, null);
    const revoke = await revokeAnalytics(
      new Request(`${origin}/api/analytics/visit`, {
        method: 'DELETE',
        headers: { origin, cookie: `${analyticsCookie}=${token}` },
      }),
    );
    expect(revoke.status).toBe(204);
    expect(revoke.headers.get('set-cookie')).toContain('Max-Age=0');
    expect(
      (
        await payload.db.drizzle.execute(
          sql`SELECT id FROM analytics_visitors WHERE visitor_hash=${hashes[5]}`,
        )
      ).rows,
    ).toHaveLength(0);
  }, 30000);

  it('records Instagram sources with consent and redirects a localized link in under 100ms after warm-up', async () => {
    const created = await payload.create({
      collection: 'shortLinks',
      locale: 'ru',
      overrideAccess: true,
      data: { slug: prefix, targetPath: '/ru/music', localizedTarget: '/music' },
    });
    linkId = created.id;
    await payload.update({
      collection: 'shortLinks',
      id: created.id,
      locale: 'uk',
      overrideAccess: true,
      data: { localizedTarget: '/watch' },
    });
    const request = new Request(
      `${env.NEXT_PUBLIC_SITE_URL}/go/${prefix}?utm_source=instagram&utm_medium=bio&utm_campaign=fixture`,
      {
        headers: {
          'accept-language': 'uk-UA',
          referer: `https://${fixtureHost}/?private=1`,
          cookie: `${analyticsConsentCookie}=${encodeURIComponent(analyticsConsentValue(true))}`,
        },
      },
    );
    await resolveShortLink(request, prefix);
    const durations: number[] = [];
    for (let index = 0; index < 10; index++) {
      const started = performance.now();
      const response = await resolveShortLink(request, prefix);
      durations.push(performance.now() - started);
      expect(response.status).toBe(307);
      expect(new URL(response.headers.get('location') ?? '').pathname).toBe('/uk/watch');
    }
    expect(Math.max(...durations)).toBeLessThan(100);
    const counted = await payload.findByID({
      collection: 'shortLinks',
      id: created.id,
      overrideAccess: true,
      depth: 0,
    });
    expect(counted.clicks).toBe(11);
    const aggregate = await payload.find({
      collection: 'pageViews',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: {
        path: { equals: '/go/[slug]' },
        referrerHost: { equals: fixtureHost },
        date: { equals: utcDay(Date.now()) },
      },
    });
    expect(aggregate.docs[0]).toMatchObject({
      count: 11,
      locale: 'uk',
      referrerHost: fixtureHost,
      utmSource: 'instagram',
      utmMedium: 'bio',
      utmCampaign: '',
    });
    await resolveShortLink(new Request(`${env.NEXT_PUBLIC_SITE_URL}/go/${prefix}`), prefix);
    const untracked = await payload.findByID({
      collection: 'shortLinks',
      id: created.id,
      overrideAccess: true,
      depth: 0,
    });
    expect(untracked.clicks).toBe(11);
  }, 30000);
});

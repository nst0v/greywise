import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';

import { createLocalReq } from 'payload';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { getPayloadClient } from '@/lib/payload';
import { getReadyRedis } from '@/lib/redis';
import { getAnalyticsReport } from '@/modules/analytics/report';
import { listFanCities } from '@/modules/fan-creations/map';
import { readThread } from '@/modules/forum/detail';
import { listThreads } from '@/modules/forum/queries';
import { searchForum } from '@/modules/forum/search';
import {
  getContentDetail,
  getContentList,
  getHomeFilm,
  getHomeLayout,
  getHomeReels,
  getHomeStats,
} from '@/modules/public-content/service';
import { homeStatsCacheKey } from '@/modules/public-content/stats';
import { lexicalText } from '@/testing/factories/content';

import type { User } from '@/payload-types';
import type { CollectionSlug, Payload, PayloadRequest } from 'payload';

// Exercise cold service reads with real PostgreSQL, outside Next's request/cache runtime.
vi.mock('next/cache', () => ({
  unstable_cache: (callback: () => Promise<unknown>) => callback,
  revalidateTag: vi.fn(),
}));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));

let payload: Payload;
let guest: PayloadRequest;
let admin: User;
let category = 0;
let thread = 0;
let postSlug = '';
const created: { collection: CollectionSlug; id: number }[] = [];
const context = () => ({ demoSeed: true, forumModeration: true });
type Query = { sql: string; parameters: unknown[] };
const samples: Query[] = [];
const measurements: { service: string; queries: number; budget: number; passed: boolean }[] = [];
const plans: Record<string, unknown> = {};
let cardinalities: Record<string, unknown>[] = [];

function observed(input: unknown, parameters: unknown): Query {
  const query = input && typeof input === 'object' ? input : {};
  const sql: unknown = typeof input === 'string' ? input : Reflect.get(query, 'text');
  const values: unknown = Array.isArray(parameters) ? parameters : Reflect.get(query, 'values');
  return {
    sql: typeof sql === 'string' ? sql : '',
    parameters: Array.isArray(values) ? values : [],
  };
}
async function measure<T>(service: string, budget: number, run: () => Promise<T>): Promise<T> {
  const spy = vi.spyOn(payload.db.pool, 'query');
  let queries: Query[] = [];
  try {
    const result = await run();
    queries = spy.mock.calls.map((call) => observed(call[0], call[1]));
    samples.push(...queries);
    measurements.push({
      service,
      queries: queries.length,
      budget,
      passed: queries.length <= budget,
    });
    if (budget > 0) expect(queries.length, service).toBeGreaterThan(0);
    expect(queries.length, service).toBeLessThanOrEqual(budget);
    return result;
  } finally {
    spy.mockRestore();
  }
}
function keep<T extends { id: number }>(collection: CollectionSlug, value: T): T {
  created.push({ collection, id: value.id });
  return value;
}
async function reply(index: number) {
  return keep(
    'posts_forum',
    await payload.create({
      collection: 'posts_forum',
      overrideAccess: true,
      context: context(),
      data: {
        thread,
        author: admin.id,
        body: lexicalText(`Сохранила эту паузу после песни. ${index}`),
        status: 'visible',
        depth: 0,
      },
    }),
  );
}

beforeAll(async () => {
  payload = await getPayloadClient();
  guest = await createLocalReq({}, payload);
  await (await getReadyRedis()).del(homeStatsCacheKey);
  const staff = await payload.find({
    collection: 'users',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { roles: { contains: 'admin' } },
  });
  const user = staff.docs[0];
  if (!user)
    throw new Error('Apply migrations and seed the local administrator before query checks.');
  admin = user;
  const suffix = randomUUID();
  category = keep(
    'forumCategories',
    await payload.create({
      collection: 'forumCategories',
      overrideAccess: true,
      context: context(),
      locale: 'ru',
      data: {
        title: 'После репетиции',
        slug: `query-${suffix}`,
        singleLanguage: true,
        _status: 'published',
      },
    }),
  ).id;
  postSlug = `query-${suffix}`;
  keep(
    'posts',
    await payload.create({
      collection: 'posts',
      overrideAccess: true,
      context: context(),
      locale: 'ru',
      data: {
        title: 'Пауза после песни',
        slug: postSlug,
        body: lexicalText('После песни оставили немного тишины.'),
        author: admin.id,
        singleLanguage: true,
        _status: 'published',
        minLevel: 0,
      },
    }),
  );
  thread = keep(
    'threads',
    await payload.create({
      collection: 'threads',
      overrideAccess: true,
      context: context(),
      data: {
        category,
        author: admin.id,
        title: 'Пауза после песни',
        body: lexicalText('После песни оставили немного тишины.'),
        language: 'ru',
        status: 'visible',
      },
    }),
  ).id;
  await reply(1);
  const result = await payload.db.pool.query<Record<string, unknown>>(`SELECT
    (SELECT count(*) FROM users) AS users,
    (SELECT count(*) FROM posts) AS blog_posts,
    (SELECT count(*) FROM threads) AS threads,
    (SELECT count(*) FROM posts_forum) AS forum_posts,
    (SELECT count(*) FROM fan_uploads) AS fan_uploads,
    (SELECT count(*) FROM analytics_visitors) AS analytics_visitors,
    (SELECT count(*) FROM analytics_days) AS analytics_days`);
  cardinalities = result.rows;
}, 30_000);

afterAll(async () => {
  try {
    await mkdir('docs/reports', { recursive: true });
    await writeFile(
      'docs/reports/query-evidence.json',
      JSON.stringify(
        {
          measuredAt: new Date().toISOString(),
          scope:
            'Real PostgreSQL statements in cold domain-service reads; excludes HTTP, shared layouts and authentication middleware.',
          cardinalities,
          measurements,
          plans,
        },
        null,
        2,
      ) + '\n',
    );
    for (const record of [...created].reverse())
      await payload.delete({ ...record, overrideAccess: true, context: context() });
  } finally {
    const redis = await getReadyRedis().catch(() => undefined);
    if (redis) {
      await redis.del(homeStatsCacheKey).catch(() => undefined);
      redis.disconnect();
    }
    if (payload) await payload.destroy();
  }
});

function planSummary(input: unknown): unknown {
  if (!input || typeof input !== 'object') return input;
  if (Array.isArray(input)) return input.map(planSummary);
  const allowed = new Set([
    'Plan',
    'Plans',
    'Node Type',
    'Relation Name',
    'Index Name',
    'Plan Rows',
    'Actual Rows',
    'Actual Loops',
    'Actual Total Time',
    'Planning Time',
    'Execution Time',
    'Shared Hit Blocks',
    'Shared Read Blocks',
    'Rows Removed by Filter',
    'Sort Method',
    'Sort Space Used',
    'Sort Space Type',
  ]);
  return Object.fromEntries(
    Object.entries(input)
      .filter(([key]) => allowed.has(key))
      .map(([key, value]) => [key, planSummary(value)]),
  );
}

describe('real PostgreSQL query budgets', () => {
  it('bounds the homepage data reads', async () => {
    await measure('home data', 42, () =>
      Promise.all([
        getHomeLayout('ru'),
        getHomeStats('ru'),
        getContentList('news', 'ru'),
        getContentList('videos', 'ru'),
        getContentList('albums', 'ru'),
        getHomeFilm('ru'),
        getHomeReels('ru'),
      ]),
    );
  });
  it('shares cached homepage integer counts across locales without another SQL statement', async () => {
    await getHomeStats('ru');
    const stats = await measure('home stats warm', 0, () => getHomeStats('uk'));
    expect(stats).toHaveLength(3);
    const ttl = await (await getReadyRedis()).ttl(homeStatsCacheKey);
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(60);
  });
  it('bounds an unlocked blog detail including the alternate locale', async () => {
    const post = await measure('blog detail', 8, () => getContentDetail('posts', postSlug, 'ru'));
    expect(post?.body).toBeDefined();
  });
  it('bounds the thread list', async () => {
    await measure('thread list', 12, () =>
      listThreads(payload, guest, { locale: 'ru', filter: 'new' }),
    );
  });
  it('keeps thread reads bounded when the page grows from one to twenty replies', async () => {
    await measure('thread detail: 1 reply', 12, () =>
      readThread(payload, guest, { id: thread, locale: 'ru', sort: 'oldest' }),
    );
    const small = measurements.at(-1)?.queries ?? 0;
    for (let index = 2; index <= 20; index++) await reply(index);
    const page = await measure('thread detail: 20 replies', 12, () =>
      readThread(payload, guest, { id: thread, locale: 'ru', sort: 'oldest' }),
    );
    expect(page.posts).toHaveLength(20);
    expect(measurements.at(-1)?.queries).toBeLessThanOrEqual(small + 2);
  });
  it('records EXPLAIN ANALYZE for five real aggregate/search statements', async () => {
    await measure('forum search', 14, () =>
      searchForum(payload, guest, { q: 'песня', locale: 'ru' }),
    );
    await measure('city aggregates', 1, () => listFanCities('ru'));
    await measure('analytics report', 6, () =>
      getAnalyticsReport(payload, admin, {
        since: new Date(Date.now() - 90 * 86400000).toISOString(),
        until: new Date().toISOString(),
      }),
    );
    const selections = {
      'category-counts': (sql: string) => sql.includes('SELECT t.category_id,count(*)'),
      'moderation-time': (sql: string) => sql.includes('WITH submissions AS'),
      'forum-search': (sql: string) => sql.includes("plainto_tsquery('russian'"),
      'city-map': (sql: string) => sql.includes('count(DISTINCT u.author_id)'),
      'analytics-cohorts': (sql: string) => sql.includes('WITH visitors AS'),
    };
    for (const [name, matches] of Object.entries(selections)) {
      const sample = samples.find((query) => matches(query.sql));
      if (!sample) throw new Error(`Missing observed query: ${name}`);
      expect(sample.sql.trim()).toMatch(/^(?:SELECT|WITH)\b/iu);
      const result = await payload.db.pool.query<Record<string, unknown>>(
        `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${sample.sql}`,
        sample.parameters,
      );
      plans[name] = { sql: sample.sql, plan: planSummary(result.rows[0]?.['QUERY PLAN']) };
      expect(plans[name]).toBeDefined();
    }
  }, 30_000);
});

import { createHash } from 'node:crypto';

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const database = vi.hoisted(() => ({
  connect: vi.fn(async () => undefined),
  query: vi.fn(async (_sql: string, _values?: unknown[]) => ({ rows: [] })),
  end: vi.fn(async () => undefined),
  constructors: vi.fn(),
}));
vi.mock('pg', async (importOriginal) => {
  const actual = await importOriginal<typeof import('pg')>();
  return {
    ...actual,
    default: {
      ...actual,
      Client: class {
        constructor(options: unknown) {
          database.constructors(options);
        }
        connect = database.connect;
        query = database.query;
        end = database.end;
      },
    },
  };
});
vi.mock('@/lib/env', () => ({ env: { DATABASE_URI: 'postgres://unit.invalid/fixture' } }));
vi.mock('@/modules/analytics/storage', () => ({
  analyticsHash: (kind: string, value: string | number) =>
    createHash('sha256').update(`${kind}:${value}`).digest('hex'),
}));

import { seedAnalytics } from './seed-analytics';
import { day } from './writer';

import type { DemoAccounts } from './seed-accounts';

const now = Date.parse('2040-06-14T12:00:00Z');
const fans = Array.from({ length: 300 }, (_, index) => ({
  id: index + 10,
  locale: index % 5 < 3 ? 'ru' : 'uk',
  createdAt: new Date(now - (10 + (index % 50)) * day).toISOString(),
  ...(index % 2 ? { lastSeenAt: new Date(now - day).toISOString() } : {}),
}));
const accounts = { fans } as unknown as DemoAccounts;
const jsonRows = (sqlFragment: string) => {
  const call = database.query.mock.calls.find(([query]) => query.includes(sqlFragment));
  return z.array(z.record(z.string(), z.unknown())).parse(JSON.parse(String(call?.[1]?.[0])));
};
beforeEach(() => {
  vi.clearAllMocks();
  database.query.mockResolvedValue({ rows: [] });
});

describe('fictional analytics graph', () => {
  it('stores only deterministic hashes and aggregates in one transaction, covering guests, conversions and locales', async () => {
    await seedAnalytics(accounts, 'first-fixture', now);
    expect(database.query.mock.calls[0]?.[0]).toBe('BEGIN');
    expect(database.query.mock.calls.at(-1)?.[0]).toBe('COMMIT');
    expect(database.end).toHaveBeenCalledOnce();
    const visitors = jsonRows('INSERT INTO analytics_visitors');
    const days = jsonRows('INSERT INTO analytics_days');
    expect(visitors).toHaveLength(1800);
    expect(new Set(visitors.map((visitor) => visitor.visitor_hash)).size).toBe(1800);
    expect(visitors.filter((visitor) => visitor.account_hash !== null)).toHaveLength(300);
    expect(visitors.filter((visitor) => visitor.registered_at !== null)).toHaveLength(300);
    expect(visitors.filter((visitor) => visitor.vip_at !== null)).toHaveLength(25);
    expect(visitors.filter((visitor) => visitor.course_at !== null)).toHaveLength(8);
    const allowed = [
      'visitor_hash',
      'account_hash',
      'first_seen',
      'last_seen',
      'registered_at',
      'vip_at',
      'course_at',
    ];
    for (const visitor of visitors) {
      expect(Object.keys(visitor).sort()).toEqual([...allowed].sort());
      expect(visitor.visitor_hash).toMatch(/^[a-f0-9]{64}$/u);
      if (visitor.account_hash !== null) expect(visitor.account_hash).toMatch(/^[a-f0-9]{64}$/u);
      expect(Date.parse(String(visitor.first_seen))).toBeLessThanOrEqual(
        Date.parse(String(visitor.last_seen)),
      );
      expect(Date.parse(String(visitor.last_seen))).toBeLessThanOrEqual(now);
    }
    const visitorIds = new Set(visitors.map((visitor) => visitor.visitor_hash));
    expect(new Set(days.map((day) => day.locale))).toEqual(new Set(['ru', 'uk']));
    for (const activity of days) {
      expect(visitorIds.has(activity.visitor_hash)).toBe(true);
      expect(Object.keys(activity).sort()).toEqual(
        ['visitor_hash', 'date', 'locale', 'country'].sort(),
      );
      expect(Date.parse(String(activity.date)) % day).toBe(0);
      expect(Date.parse(String(activity.date))).toBeLessThanOrEqual(now);
    }
    const views = database.query.mock.calls.filter(([query]) =>
      query.includes('INSERT INTO page_views'),
    );
    expect(views).toHaveLength(60 * 2 * 9);
    expect(new Set(views.map(([, values]) => values?.[0])).size).toBe(60);
    for (const [sql, values] of views) {
      expect(sql).toContain('(true,$1,$2,$3,');
      expect(values?.[1]).toMatch(
        /^\/(?:ru|uk)(?:\/(?:music|watch|journal|courses|community|fans|shop|vip))?$/u,
      );
      expect(values?.[3]).toBe('demo-first-fixture');
      expect(Number.isInteger(values?.[4])).toBe(true);
      expect(Number(values?.[4])).toBeGreaterThan(0);
      expect(sql).not.toContain('first-fixture');
    }
    expect(database.query.mock.calls.map(([sql]) => sql).join('\n')).not.toMatch(
      /\b(?:email|ip_address|user_agent|password)\b/u,
    );
  });
  it('changes visitor pseudonyms between isolated demo batches', async () => {
    await seedAnalytics(accounts, 'first-fixture', now);
    const first = jsonRows('INSERT INTO analytics_visitors')[0]?.visitor_hash;
    database.query.mockClear();
    await seedAnalytics(accounts, 'second-fixture', now);
    expect(jsonRows('INSERT INTO analytics_visitors')[0]?.visitor_hash).not.toBe(first);
  });
  it.each([
    'INSERT INTO analytics_visitors',
    'INSERT INTO analytics_days',
    'INSERT INTO page_views',
  ])('rolls back a failed %s write and always closes the connection', async (fragment) => {
    const failure = new Error('test database unavailable');
    database.query.mockImplementation(async (sql) => {
      if (sql.includes(fragment)) throw failure;
      return { rows: [] };
    });
    await expect(seedAnalytics(accounts, 'broken-fixture', now)).rejects.toBe(failure);
    expect(database.query).toHaveBeenCalledWith('ROLLBACK');
    expect(database.query).not.toHaveBeenCalledWith('COMMIT');
    expect(database.end).toHaveBeenCalledOnce();
  });
});

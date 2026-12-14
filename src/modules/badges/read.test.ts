import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), find: vi.fn() }));
vi.mock('@/lib/payload', () => ({ getPayloadClient: () => mocks }));
vi.mock('payload', () => ({ createLocalReq: (input: unknown) => input }));
vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));

import { getBadgeCatalog } from './read';

const secret = {
  id: 8,
  code: 'secret-midnight',
  title: 'Ночная песня',
  description: 'Полуночный визит',
  rarity: 'rare',
  isSecret: true,
  isActive: true,
  criteria: { type: 'counter', event: 'DailyVisit', threshold: 1 },
};
const normal = {
  ...secret,
  id: 9,
  code: 'listener',
  isSecret: false,
  criteria: { type: 'counter', event: 'DailyVisit', threshold: 2 },
};

beforeEach(() => {
  vi.clearAllMocks();
});
describe('badge public projection', () => {
  it('keeps secret names, art codes and descriptions out of the locked response', async () => {
    mocks.auth.mockResolvedValue({ user: null });
    mocks.find.mockResolvedValue({ docs: [secret, normal] });
    const badges = await getBadgeCatalog('ru');
    expect(badges[0]).toMatchObject({
      title: '',
      code: 'secret',
      description: '',
      progress: null,
      locked: true,
    });
    expect(badges[1]).toMatchObject({
      title: normal.title,
      code: normal.code,
      locked: true,
      progress: { current: 0, target: 2 },
    });
    expect(mocks.find).toHaveBeenCalledTimes(1);
  });
  it('counts completed conditions without revealing a locked secret or guessing rank', async () => {
    mocks.auth.mockResolvedValue({ user: { id: 4, xp: 100 } });
    const first = { type: 'counter', event: 'XpEarned', threshold: 100 };
    const criteria = { type: 'composite', allOf: [first, normal.criteria] };
    const mixed = { type: 'composite', allOf: [first, { type: 'manual' }] };
    mocks.find.mockImplementation(({ collection }: { collection: string }) => ({
      docs:
        collection === 'badges'
          ? [
              { ...normal, criteria },
              { ...secret, criteria },
              { ...normal, criteria: mixed },
            ]
          : [],
    }));
    const rows = await getBadgeCatalog('uk');
    expect(rows.map((badge) => badge.progress)).toEqual([{ current: 1, target: 2 }, null, null]);
  });
  it('includes later pages of definitions and owner awards, and counts visible streaks', async () => {
    mocks.auth.mockResolvedValue({ user: { id: 4 } });
    mocks.find.mockImplementation(({ collection, page }: { collection: string; page: number }) => {
      if (collection === 'badges')
        return page === 1
          ? {
              docs: [{ ...normal, criteria: { type: 'streak', event: 'DailyVisit', days: 7 } }],
              hasNextPage: true,
            }
          : { docs: [secret], hasNextPage: false };
      if (collection === 'userBadges')
        return page === 1
          ? { docs: [{ id: 13, badge: 400 }], hasNextPage: true }
          : { docs: [{ id: 14, badge: secret.id }], hasNextPage: false };
      return {
        docs: [
          {
            key: 'today',
            type: 'DailyVisit',
            subjectCollection: 'users',
            subjectId: '4',
            occurredAt: new Date().toISOString(),
          },
        ],
      };
    });
    const rows = await getBadgeCatalog('uk');
    expect(rows).toMatchObject([
      { id: normal.id, locked: true, progress: { current: 1, target: 7 } },
      { id: secret.id, locked: false, awardId: 14, title: secret.title },
    ]);
    expect(mocks.find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'userBadges',
        page: 2,
        overrideAccess: false,
        where: { user: { equals: 4 }, revokedAt: { exists: false } },
      }),
    );
  });
  it('reveals only the current owner award and derives progress from unrevoked facts', async () => {
    mocks.auth.mockResolvedValue({ user: { id: 4 } });
    mocks.find.mockImplementation(({ collection }: { collection: string }) => {
      if (collection === 'badges') return { docs: [secret, normal] };
      if (collection === 'userBadges') return { docs: [{ id: 10, badge: secret.id }] };
      return {
        docs: [
          {
            key: 'visit1',
            type: 'DailyVisit',
            subjectCollection: 'users',
            subjectId: '4',
            occurredAt: '2026-01-01T10:00:00.000Z',
            revokedAt: null,
          },
          {
            key: 'visit2',
            type: 'DailyVisit',
            subjectCollection: 'users',
            subjectId: '4',
            occurredAt: '2026-01-02T10:00:00.000Z',
            revokedAt: '2026-01-03T10:00:00.000Z',
          },
        ],
        hasNextPage: false,
      };
    });
    const badges = await getBadgeCatalog('ru');
    expect(badges[0]).toMatchObject({
      title: secret.title,
      code: secret.code,
      locked: false,
      awardId: 10,
    });
    expect(badges[1]?.progress).toEqual({ current: 1, target: 2 });
    expect(mocks.find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'badgeEvents',
        overrideAccess: false,
        where: { user: { equals: 4 } },
      }),
    );
  });
});

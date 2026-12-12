import { describe, expect, it, vi } from 'vitest';

import { summarize } from '@/modules/polls/model';

import { seedPollHistory } from './poll-history';
import { originalPoll } from './previous-trip-sample';
import { tripPoll } from './trip';
import { day } from './writer';

import type { Locale } from '@/i18n/config';
import type { Payload } from 'payload';

vi.mock('@/lib/env', async (load) => {
  const actual = await load<typeof import('@/lib/env')>();
  return {
    ...actual,
    env: {
      ...actual.env,
      NODE_ENV: 'test',
      DATABASE_URI: 'postgresql://localhost/greywiese_demo_verify',
    },
  };
});
vi.mock('payload', async (load) => ({
  ...(await load<typeof import('payload')>()),
  createLocalReq: async ({ req }: { req: object }, payload: Payload) => ({ ...req, payload }),
}));

type Vote = { demo: boolean; user: number; poll: number; optionId: string; createdAt: string };
type Insert = { collection: string; locale: Locale; data: Record<string, unknown> };

function sample() {
  const now = Date.now();
  const trip = (locale: Locale) => ({
    ...tripPoll(locale),
    id: 9,
    demo: true,
    _status: 'published',
    endsAt: new Date(now + day).toISOString(),
    publishedAt: new Date(now - day).toISOString(),
    options: tripPoll(locale).options.map((entry, i) => ({ ...entry, id: String(i) })),
  });
  const current = trip('ru');
  const translation = trip('uk');
  const archive = {
    ...current,
    id: 10,
    endsAt: new Date(now - 2 * day).toISOString(),
    options: originalPoll.ru.labels.map((label, i) => ({ label, id: 'archived-' + i })),
  };
  const existing = { totalDocs: 1, docs: [current] };
  const users = Array.from({ length: 157 }, (_, i) => ({
    id: i + 1,
    demo: true,
    roles: ['fan'],
    email: `demo-fan-${i}@greywiese.invalid`,
  }));
  const votes: Vote[] = [];
  const api = {
    db: {
      beginTransaction: vi.fn(async () => 42),
      commitTransaction: vi.fn(),
      rollbackTransaction: vi.fn(),
    },
    collections: { polls: { config: { versions: true, fields: [] } } },
    find: vi.fn(async ({ collection }: { collection: string }) =>
      collection === 'polls' ? existing : { docs: users },
    ),
    findByID: vi.fn(async ({ id }: { id: number }) => (id === 9 ? translation : archive)),
    create: vi.fn(async ({ collection, data }: Insert) => {
      if (collection === 'polls') return archive;
      votes.push(data as Vote);
      return { id: votes.length };
    }),
    update: vi.fn(),
  };
  return {
    api,
    current,
    translation,
    users,
    existing,
    votes,
    archive,
    run: () => seedPollHistory(api as unknown as Payload),
  };
}

describe('closed demo poll', () => {
  it('creates only the historical poll and its marked votes and skips a second run', async () => {
    const { api, votes, archive, existing, run } = sample();
    expect(await run()).toMatchObject({ changed: true, votes: 157, activeId: 9, pollId: 10 });
    expect(api.create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'polls',
        locale: 'ru',
        data: expect.objectContaining({ demo: true, title: originalPoll.ru.title }),
      }),
    );
    expect(api.update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'polls',
        locale: 'uk',
        id: 10,
        data: expect.objectContaining({ title: originalPoll.uk.title }),
      }),
    );
    expect(
      votes.every((vote) => vote.demo && vote.poll === 10 && vote.createdAt < archive.endsAt),
    ).toBe(true);
    expect(new Set(votes.map((vote) => vote.user)).size).toBe(157);
    const result = summarize(
      archive,
      archive.options.map(({ id }) => ({
        optionId: id,
        votes: votes.filter((row) => row.optionId === id).length,
        selected: false,
      })),
    );
    expect(result.options.map((option) => option.percent)).toEqual([29, 53, 18]);
    expect(result.winnerId).toBe('archived-1');
    expect(result.selected).toBeNull();
    existing.totalDocs = 2;
    expect(await run()).toMatchObject({ changed: false });
    expect(api.create).toHaveBeenCalledTimes(158);
  });
  it('avoids edited samples and excludes real people', async () => {
    const { current, translation, users, api, run } = sample();
    current.demo = false;
    expect(await run()).toMatchObject({ changed: false });
    current.demo = true;
    translation.title = 'Інше запитання';
    expect(await run()).toMatchObject({ changed: false });
    translation.title = tripPoll('uk').title;
    users.splice(0, 1, { id: 201, demo: false, email: 'person@example.invalid', roles: ['fan'] });
    expect(await run()).toMatchObject({ changed: false });
    expect(api.create).not.toHaveBeenCalled();
  });
  it('rolls back the entire poll if a vote cannot be saved', async () => {
    const { api, archive, run } = sample();
    api.create.mockResolvedValueOnce(archive).mockRejectedValueOnce(new Error('write failed'));
    await expect(run()).rejects.toThrow('write failed');
    expect(api.db.commitTransaction).not.toHaveBeenCalled();
    expect(api.db.rollbackTransaction).toHaveBeenCalledWith(42);
  });
});

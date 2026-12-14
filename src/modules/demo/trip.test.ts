import { describe, expect, it, vi } from 'vitest';

import { channelPost, richText } from './channel-posts';
import { originalNote, originalPoll, tripSlug } from './previous-trip-sample';
import { refreshTripInTransaction } from './refresh-trip';
import { tripNote, tripPoll } from './trip';

import type { Locale } from '@/i18n/config';
import type { Poll, Post } from '@/payload-types';
import type { PayloadRequest } from 'payload';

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

function previous(locale: Locale) {
  const [title, excerpt, body] = originalNote[locale];
  const base = {
    demo: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    publishedAt: '2026-01-01T00:00:00Z',
    minLevel: 0,
    singleLanguage: false,
    _status: 'published' as const,
  };
  const post: Post = {
    ...base,
    id: 35,
    slug: tripSlug,
    author: 7,
    title,
    excerpt,
    body: richText(body),
    format: 'projects',
    series: 'together',
  };
  const poll: Poll = {
    ...base,
    id: 21,
    endsAt: '2026-01-08T00:00:00Z',
    title: originalPoll[locale].title,
    options: originalPoll[locale].labels.map((label, i) => ({ label, id: String(i) })),
  };
  return { poll, post };
}

function sample(votes = 0) {
  const ru = previous('ru');
  const uk = previous('uk');
  const artist = { demo: true, roles: ['artist'] };
  const versions = {
    totalDocs: 3,
    docs: ['published', 'draft', 'draft'].map((status, i) => ({
      latest: i === 0,
      version: { _status: status },
    })),
  };
  const api = {
    db: { sessions: { '42': { db: { execute: vi.fn() } } } },
    find: vi.fn(async ({ collection }: { collection: string }) => ({
      totalDocs: 1,
      docs: [collection === 'posts' ? ru.post : ru.poll],
    })),
    findByID: vi.fn(async ({ collection }: { collection: string }) =>
      collection === 'posts' ? uk.post : collection === 'polls' ? uk.poll : artist,
    ),
    findVersions: vi.fn(async () => versions),
    count: vi.fn(async () => ({ totalDocs: votes })),
    create: vi.fn(async () => ({ id: 22 })),
    update: vi.fn(async ({ id }: { id: number; data: { options?: { id: string }[] } }) => ({ id })),
  };
  const req = { transactionID: 42, payload: api } as unknown as PayloadRequest;
  return { ru, uk, artist, versions, api, run: () => refreshTripInTransaction(req) };
}

describe('local trip example', () => {
  it('uses the same bilingual destinations in the seed and the follow-up post', () => {
    expect(tripPoll('ru').options.map((row) => row.label)).toEqual(['Греция', 'Таиланд', 'США']);
    expect(tripPoll('uk').options.map((row) => row.label)).toEqual(['Греція', 'Таїланд', 'США']);
    expect(tripNote.ru[1]).toContain('Греция, Таиланд или США');
    expect(tripNote.uk[1]).toContain('Греції, Таїланду й США');
  });
  it('replaces an unused poll with fresh IDs shared across translations', async () => {
    const { api, run } = sample();
    expect(await run()).toMatchObject({ changed: true, pollId: 21, postId: 35, preservedVotes: 0 });
    expect(api.create).not.toHaveBeenCalled();
    const rows = api.update.mock.calls.slice(0, 2).map(([call]) => {
      const { data } = call;
      return data.options?.map((row) => row.id);
    });
    expect(rows[0]).toEqual(rows[1]);
    expect(new Set(rows[0]).size).toBe(3);
    expect(rows[0]?.every((id) => !['0', '1', '2'].includes(id))).toBe(true);
    expect(api.update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'posts',
        id: 35,
        locale: 'uk',
        data: expect.objectContaining({
          title: tripNote.uk[0],
          body: channelPost({ ...tripNote, slug: tripSlug }, 'uk', Date.now()).body,
        }),
      }),
    );
  });
  it('opens a separate poll instead of changing any recorded choices', async () => {
    const { api, run } = sample(1);
    expect(await run()).toMatchObject({ changed: true, pollId: 22, preservedVotes: 1 });
    expect(api.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ demo: true, title: tripPoll('ru').title }),
      }),
    );
    expect(api.update.mock.calls.every(([call]) => call.id !== 21)).toBe(true);
    expect(api.update).not.toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'pollVotes' }),
    );
  });
  const edits: ((value: ReturnType<typeof sample>) => void)[] = [
    ({ ru }) => {
      ru.poll.demo = false;
    },
    ({ uk }) => {
      uk.post.demo = false;
    },
    ({ ru }) => {
      ru.post.pinned = true;
    },
    ({ uk }) => {
      uk.post.body = richText('Зовсім інший текст.');
    },
    ({ uk }) => {
      uk.poll.options.reverse();
    },
    ({ ru }) => {
      ru.poll.resultPost = 12;
    },
    ({ ru }) => {
      ru.poll.title = tripPoll('ru').title;
    },
    ({ artist }) => {
      artist.demo = false;
    },
    ({ versions }) => {
      versions.totalDocs++;
    },
  ];
  it.each(edits)('skips edited, unmarked and already migrated examples (%#)', async (edit) => {
    const data = sample();
    edit(data);
    expect(await data.run()).toMatchObject({ changed: false });
    expect(data.api.create).not.toHaveBeenCalled();
    expect(data.api.update).not.toHaveBeenCalled();
  });
});

import { describe, expect, it, vi } from 'vitest';

import { communityCollections } from '@/collections/community';
import { roles } from '@/modules/schema/constants';
import { fieldsWriteSchema } from '@/modules/schema/validation';
import { communityFactories } from '@/testing/factories/community';

import { readForumCategories, readForumPosts, readThreads } from './access';

import type { Role } from '@/modules/schema/constants';
import type { Field, PayloadRequest } from 'payload';

function request(role: Role | null, paid = false, adult = false): PayloadRequest {
  return {
    context: {},
    user: role
      ? {
          id: 7,
          roles: [role],
          _verified: true,
          createdAt: '2020-01-01T00:00:00.000Z',
          ...(adult ? { adultConfirmedAt: '2026-01-01T00:00:00Z' } : {}),
        }
      : null,
    payload: {
      db: { drizzle: { execute: vi.fn().mockResolvedValue({ rows: [] }) } },
      find: vi
        .fn()
        .mockResolvedValue({ docs: paid ? [{ plan: { level: 1, isActive: true } }] : [] }),
    },
  } as unknown as PayloadRequest;
}

type WriteCapability = 'editor' | 'staff' | 'admin' | 'none';
const writePolicy: Record<string, readonly [WriteCapability, WriteCapability, WriteCapability]> = {
  forumCategories: ['editor', 'editor', 'editor'],
  threads: ['admin', 'admin', 'admin'],
  posts_forum: ['admin', 'admin', 'admin'],
  postRevisions: ['admin', 'none', 'none'],
  reactions: ['none', 'none', 'none'],
  threadSubscriptions: ['none', 'none', 'none'],
  mentions: ['none', 'none', 'none'],
  favorites: ['none', 'none', 'none'],
  fanUploads: ['staff', 'staff', 'staff'],
  uploadSessions: ['none', 'none', 'none'],
  contests: ['editor', 'editor', 'editor'],
  contestVotes: ['none', 'none', 'none'],
  fanOfMonth: ['editor', 'editor', 'editor'],
  badges: ['editor', 'editor', 'editor'],
  userBadges: ['none', 'none', 'none'],
  xpEvents: ['none', 'none', 'none'],
  reports: ['staff', 'staff', 'staff'],
  moderationActions: ['staff', 'none', 'none'],
  moderationTemplates: ['staff', 'staff', 'staff'],
  privateDataViews: ['none', 'none', 'none'],
  copyrightNotices: ['none', 'editor', 'none'],
  appeals: ['staff', 'none', 'none'],
  wordFilters: ['staff', 'staff', 'staff'],
  notificationPrefs: ['none', 'none', 'none'],
  notifications: ['none', 'none', 'none'],
  notificationDeliveries: ['admin', 'admin', 'admin'],
  telegramLinks: ['none', 'none', 'none'],
  announcements: ['editor', 'editor', 'editor'],
};
function allowed(capability: WriteCapability, role: Role) {
  return capability === 'staff'
    ? ['admin', 'artist', 'moderator'].includes(role)
    : capability === 'editor'
      ? ['admin', 'artist'].includes(role)
      : capability === 'admin' && role === 'admin';
}

function requiredFields(fields: Field[], input: Record<string, unknown>) {
  for (const field of fields) {
    if (!('name' in field) || !field.name) continue;
    if (
      'required' in field &&
      field.required &&
      !('defaultValue' in field && field.defaultValue !== undefined)
    ) {
      expect(input[field.name], field.name).not.toBeUndefined();
      expect(input[field.name], field.name).not.toBeNull();
    }
  }
}

describe('schema community access matrix and factories', () => {
  it('covers exactly every community collection', () => {
    expect(Object.keys(writePolicy).sort()).toEqual(
      communityCollections.map((collection) => collection.slug).sort(),
    );
    // The reward ledger is registered separately from the community collection group.
    expect(Object.keys(communityFactories).sort()).toEqual(
      [...Object.keys(writePolicy), 'badgeEvents'].sort(),
    );
  });

  for (const collection of communityCollections) {
    it.each(roles)(`${collection.slug} protects writes for %s`, async (role) => {
      const req = request(role);
      const policy = writePolicy[collection.slug];
      if (!policy) throw new Error('Missing explicit CRUD policy');
      for (const [index, operation] of (['create', 'update', 'delete'] as const).entries()) {
        const capability = policy[index];
        if (!capability) throw new Error('Missing operation policy');
        expect(await collection.access?.[operation]?.({ req }), operation).toBe(
          allowed(capability, role),
        );
      }
      expect(await collection.access?.read?.({ req })).not.toBeUndefined();
    });
    it(`${collection.slug} denies anonymous mutation`, async () => {
      const req = request(null);
      for (const operation of ['create', 'update', 'delete'] as const) {
        expect(await collection.access?.[operation]?.({ req })).toBe(false);
      }
    });
    it.each(['ru', 'uk'] as const)(`${collection.slug} builds valid %s fixture data`, (locale) => {
      const factory = communityFactories[collection.slug];
      expect(factory).toBeDefined();
      if (!factory) throw new Error('Missing fixture');
      const refs = Object.fromEntries(
        [...Object.keys(communityFactories), 'users'].map((slug, index) => [slug, index + 1]),
      );
      const data = factory(locale, 2, refs);
      expect(fieldsWriteSchema(collection.fields).safeParse(data).success).toBe(true);
      requiredFields(collection.fields, data);
    });
  }

  it('hides VIP and adult categories from an unpaid fan', async () => {
    const result = await readForumCategories({ req: request('fan') });
    expect(result).toMatchObject({
      and: expect.arrayContaining([
        { _status: { equals: 'published' } },
        { isVipOnly: { equals: false } },
        { isAdult: { equals: false } },
      ]),
    });
  });

  it('does not trust the VIP role without a live subscription', async () => {
    expect(await readForumCategories({ req: request('vip') })).toMatchObject({
      and: expect.arrayContaining([{ isVipOnly: { equals: false } }]),
    });
    const paidAdult = await readForumCategories({ req: request('vip', true, true) });
    expect(paidAdult).toMatchObject({
      and: expect.arrayContaining([
        { _status: { equals: 'published' } },
        { or: [{ minLevel: { exists: false } }, { minLevel: { less_than_equal: 1 } }] },
      ]),
    });
    expect(JSON.stringify(paidAdult)).not.toContain('isVipOnly');
    expect(JSON.stringify(paidAdult)).not.toContain('isAdult');
  });

  it('applies category and linked-content gates while retaining deletion placeholders', async () => {
    const threads = await readThreads({ req: request(null) });
    expect(threads).toMatchObject({
      and: expect.arrayContaining([
        { linkedPublished: { not_equals: false } },
        { 'category.isVipOnly': { equals: false } },
        { 'category.isAdult': { equals: false } },
      ]),
    });
    const posts = await readForumPosts({ req: request('fan') });
    expect(posts).toMatchObject({
      and: expect.arrayContaining([
        { or: [{ status: { equals: 'visible' } }, { author: { equals: 7 } }] },
        { 'thread.linkedPublished': { not_equals: false } },
        { 'thread.category.isVipOnly': { equals: false } },
      ]),
    });
    expect(JSON.stringify(threads)).not.toContain('deletedAt');
    expect(JSON.stringify(posts)).not.toContain('deletedAt');
  });
});

describe('schema community validation', () => {
  async function validate(
    slug: string,
    data: Record<string, unknown>,
    related?: Record<string, unknown>,
    originalDoc?: Record<string, unknown>,
  ) {
    const { validateCommunityWrite } = await import('./validation');
    const req = request('admin');
    req.i18n = { language: 'uk' } as PayloadRequest['i18n'];
    req.payload.findByID =
      slug === 'contestVotes'
        ? vi.fn().mockResolvedValueOnce(related?.upload).mockResolvedValueOnce(related?.contest)
        : vi.fn().mockResolvedValue(related);
    return validateCommunityWrite({
      data,
      req,
      operation: originalDoc && Object.keys(originalDoc).length > 0 ? 'update' : 'create',
      originalDoc,
      context: {},
      collection: { slug } as Parameters<typeof validateCommunityWrite>[0]['collection'],
    });
  }

  it('keeps existing thread categories immutable so reply counters stay with their category', async () => {
    await expect(validate('threads', { category: 1 })).resolves.toBeDefined();
    await expect(validate('threads', { category: 1 }, undefined, {})).resolves.toBeDefined();
    await expect(
      validate('threads', { title: 'Нове питання' }, undefined, { category: 1 }),
    ).resolves.toBeDefined();
    await expect(
      validate('threads', { category: 1 }, undefined, { category: { id: 1 } }),
    ).resolves.toBeDefined();
    await expect(
      validate('threads', { category: 2 }, undefined, { category: 1 }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      validate('threads', { category: null }, undefined, { category: 1 }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('accepts a quiet period crossing midnight and rejects impossible clock values', async () => {
    await expect(
      validate('notificationPrefs', { quietFrom: '22:30', quietTo: '07:00' }),
    ).resolves.toBeDefined();
    await expect(
      validate('notificationPrefs', { quietFrom: '25:30', quietTo: '07:00' }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(validate('notificationPrefs', { quietFrom: '22:30' })).rejects.toMatchObject({
      status: 400,
    });
  });

  it('rejects invalid month numbers, inverted contest dates and invalid regular expressions', async () => {
    await expect(validate('fanOfMonth', { month: '2026-13' })).rejects.toMatchObject({
      status: 400,
    });
    await expect(
      validate('contests', { startsAt: '2026-12-03T00:00:00Z', endsAt: '2026-12-02T00:00:00Z' }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(validate('wordFilters', { kind: 'regex', pattern: '[' })).rejects.toMatchObject({
      status: 400,
    });
  });

  it('requires content appropriate to the fan upload format', async () => {
    await expect(validate('fanUploads', { kind: 'text', caption: ' ' })).rejects.toMatchObject({
      status: 400,
    });
    await expect(validate('fanUploads', { kind: 'video' })).rejects.toMatchObject({ status: 400 });
    await expect(
      validate('fanUploads', { kind: 'text', caption: 'Мій кадр', source: 'fanCam' }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('requires parent replies from the same thread and computes nesting depth', async () => {
    const parent = { id: 2, thread: 1, depth: 0 };
    await expect(validate('posts_forum', { thread: 1, parent: 2 }, parent)).resolves.toMatchObject({
      depth: 1,
    });
    await expect(
      validate('posts_forum', { thread: 3, parent: 2, depth: 1 }, parent),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      validate('posts_forum', { thread: 1, parent: 2, depth: 2 }, parent),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('keeps votes attached to approved uploads in the current voting contest', async () => {
    const now = Date.now();
    const related = {
      upload: { id: 2, contest: 1, status: 'approved', isAdult: false },
      contest: {
        id: 1,
        status: 'voting',
        startsAt: new Date(now - 4 * 86400000).toISOString(),
        endsAt: new Date(now - 86400000).toISOString(),
        votingStartsAt: new Date(now - 86400000).toISOString(),
        votingEndsAt: new Date(now + 86400000).toISOString(),
      },
    };
    await expect(
      validate('contestVotes', { contest: 1, upload: 2, user: 7 }, related),
    ).resolves.toBeDefined();
    await expect(
      validate('contestVotes', { contest: 3, upload: 2, user: 7 }, related),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      validate('contestVotes', { contest: 1, upload: 2, user: 8 }, related),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      validate(
        'contestVotes',
        { contest: 1, upload: 2, user: 7 },
        {
          ...related,
          upload: { ...related.upload, status: 'pending' },
        },
      ),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      validate(
        'contestVotes',
        { contest: 1, upload: 2, user: 7 },
        {
          ...related,
          contest: { ...related.contest, votingEndsAt: new Date(now - 1).toISOString() },
        },
      ),
    ).rejects.toMatchObject({ status: 400 });
  });
});

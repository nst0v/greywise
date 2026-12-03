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
      ? { id: 7, roles: [role], ...(adult ? { adultConfirmedAt: '2026-01-01T00:00:00Z' } : {}) }
      : null,
    payload: {
      find: vi
        .fn()
        .mockResolvedValue({ docs: paid ? [{ plan: { level: 1, isActive: true } }] : [] }),
    },
  } as unknown as PayloadRequest;
}

const writePolicy: Record<string, 'editor' | 'staff' | 'admin' | 'none' | 'append'> = {
  forumCategories: 'editor',
  threads: 'staff',
  posts_forum: 'staff',
  postRevisions: 'append',
  reactions: 'none',
  threadSubscriptions: 'none',
  mentions: 'none',
  favorites: 'none',
  fanUploads: 'staff',
  contests: 'editor',
  contestVotes: 'none',
  fanOfMonth: 'editor',
  badges: 'editor',
  userBadges: 'none',
  xpEvents: 'none',
  reports: 'staff',
  moderationActions: 'append',
  appeals: 'staff',
  wordFilters: 'staff',
  notificationPrefs: 'none',
  notifications: 'none',
  notificationDeliveries: 'admin',
  telegramLinks: 'none',
  announcements: 'editor',
};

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
    expect(Object.keys(communityFactories).sort()).toEqual(Object.keys(writePolicy).sort());
  });

  for (const collection of communityCollections) {
    it.each(roles)(`${collection.slug} protects writes for %s`, async (role) => {
      const req = request(role);
      const policy = writePolicy[collection.slug];
      const staff = ['admin', 'artist', 'moderator'].includes(role);
      const editor = ['admin', 'artist'].includes(role);
      const create =
        policy === 'editor'
          ? editor
          : policy === 'admin'
            ? role === 'admin'
            : ['staff', 'append'].includes(policy ?? '')
              ? staff
              : false;
      expect(await collection.access?.create?.({ req })).toBe(create);
      expect(await collection.access?.update?.({ req })).toBe(policy === 'append' ? false : create);
      expect(await collection.access?.delete?.({ req })).toBe(policy === 'append' ? false : create);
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
        { status: { equals: 'visible' } },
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
    req.payload.findByID = vi.fn().mockResolvedValue(related);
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

  it('keeps votes attached to uploads belonging to the selected contest', async () => {
    await expect(
      validate('contestVotes', { contest: 1, upload: 2 }, { id: 2, contest: 1 }),
    ).resolves.toBeDefined();
    await expect(
      validate('contestVotes', { contest: 3, upload: 2 }, { id: 2, contest: 1 }),
    ).rejects.toMatchObject({ status: 400 });
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  enabled: true,
  actor: null as unknown,
  auth: vi.fn(),
  find: vi.fn(),
  byId: vi.fn(),
  count: vi.fn(),
  authorize: vi.fn(),
  categories: vi.fn(),
  list: vi.fn(),
  detail: vi.fn(),
  search: vi.fn(),
  view: vi.fn(),
  reactions: [] as Record<string, unknown>[],
}));
vi.mock('@/config/features', () => ({ isEnabled: () => mocks.enabled }));
vi.mock('@/lib/payload', () => ({
  getPayloadClient: () => ({
    auth: mocks.auth,
    find: mocks.find,
    findByID: mocks.byId,
    count: mocks.count,
  }),
}));
vi.mock('payload', () => ({ createLocalReq: async (options: unknown) => options }));
vi.mock('@/modules/forum/authorize', () => ({ authorizeForumThread: mocks.authorize }));
vi.mock('@/modules/forum/detail', () => ({ readThread: mocks.detail }));
vi.mock('@/modules/forum/search', () => ({ searchForum: mocks.search }));
vi.mock('@/modules/forum/views', () => ({ recordForumView: mocks.view }));
vi.mock('@/modules/forum/queries', async (original) => ({
  ...(await original<typeof import('@/modules/forum/queries')>()),
  readCategories: mocks.categories,
  listThreads: mocks.list,
}));

import { AuthError } from '@/modules/auth/errors';
import { encodeCursor } from '@/modules/forum/cursor';
import { forumContext, runForumRead } from '@/modules/forum/read';

beforeEach(() => {
  vi.resetAllMocks();
  mocks.enabled = true;
  mocks.actor = { id: 8, roles: ['moderator'] };
  mocks.reactions = [];
  mocks.auth.mockImplementation(() => ({ user: mocks.actor }));
  mocks.categories.mockResolvedValue([]);
  mocks.list.mockResolvedValue({ items: [], nextCursor: null });
  mocks.detail.mockResolvedValue({ id: 1, title: 'Песня' });
  mocks.search.mockResolvedValue({ items: [] });
  mocks.byId.mockResolvedValue({ id: 2, thread: 1 });
  mocks.count.mockResolvedValue({ totalDocs: 4 });
  mocks.find.mockImplementation(({ collection }: { collection: string }) => ({
    docs:
      collection === 'reactions'
        ? mocks.reactions
        : collection === 'users'
          ? [
              {
                id: 7,
                nickname: 'quiet_fan',
                roles: ['fan'],
                email: 'private@example.invalid',
                privacy: {},
              },
            ]
          : [],
  }));
});
describe('forum read capabilities and scoped projections', () => {
  it('hides a disabled forum and rejects unknown dispatch names', async () => {
    mocks.enabled = false;
    await expect(forumContext(new Headers())).rejects.toMatchObject({ status: 404 });
    expect(mocks.auth).not.toHaveBeenCalled();
    await expect(runForumRead('missing', {}, new Headers())).rejects.toMatchObject({ status: 404 });
  });
  it.each(['bannedAt', 'deletedAt', 'anonymizedAt'])(
    'downgrades a %s identity to a guest context',
    async (field) => {
      mocks.actor = { id: 8, roles: ['moderator'], [field]: '2026-01-01' };
      expect((await forumContext(new Headers())).req.user).toBeUndefined();
    },
  );
  it('returns a guest-safe category viewer and parsed locale without trusting a client user ID', async () => {
    mocks.actor = null;
    expect(await runForumRead('categories', { locale: 'uk', userId: 99 }, new Headers())).toEqual({
      categories: [],
      viewer: { canPost: false, canModerate: false, isArtist: false },
    });
    expect(mocks.categories).toHaveBeenCalledWith(expect.anything(), expect.anything(), 'uk');
    mocks.actor = { id: 8, roles: ['artist'], mutedUntil: '2999-01-01T00:00:00Z' };
    expect(await runForumRead('categories', {}, new Headers())).toMatchObject({
      viewer: { id: 8, canPost: false, canModerate: false, isArtist: true },
    });
  });
  it.each([
    ['categories', { locale: 'en' }],
    ['threads', { filter: 'secret' }],
    ['thread', { id: 0 }],
    ['search', { q: 'a' }],
    ['mentions', { q: '' }],
    ['activity', { since: 'bad' }],
    ['reactors', { collection: 'users', id: 1 }],
  ] as const)('rejects invalid %s input', async (action, input) => {
    await expect(runForumRead(action, input, new Headers())).rejects.toMatchObject({
      status: 400,
    });
    expect(mocks.find).not.toHaveBeenCalled();
    expect(mocks.count).not.toHaveBeenCalled();
  });
  it('counts a thread view only on its first page and keeps validated list/search contracts', async () => {
    expect(await runForumRead('threads', { locale: 'uk', filter: 'hot' }, new Headers())).toEqual({
      items: [],
      nextCursor: null,
    });
    expect(await runForumRead('search', { q: 'песня' }, new Headers())).toEqual({ items: [] });
    expect(await runForumRead('thread', { id: '1' }, new Headers())).toMatchObject({ id: 1 });
    await runForumRead('thread', { id: 1, cursor: 'next-page' }, new Headers());
    expect(mocks.view).toHaveBeenCalledTimes(1);
  });
  it('requires authentication for mention suggestions and never includes private user fields', async () => {
    mocks.actor = null;
    await expect(runForumRead('mentions', { q: 'qui' }, new Headers())).rejects.toMatchObject({
      status: 401,
    });
    expect(mocks.find).not.toHaveBeenCalled();
    mocks.actor = { id: 8, roles: ['fan'] };
    expect(await runForumRead('mentions', { q: 'qui' }, new Headers())).toEqual({
      items: [{ id: 7, nickname: 'quiet_fan' }],
    });
    expect(mocks.find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'users',
        limit: 8,
        select: { nickname: true },
        where: {
          and: [
            { nickname: { like: 'qui' } },
            { bannedAt: { exists: false } },
            { deletedAt: { exists: false } },
            { anonymizedAt: { exists: false } },
          ],
        },
      }),
    );
  });
  it('authorizes a thread before exposing only new nondeleted reply counts', async () => {
    const input = { thread: 1, since: '2040-01-02T12:00:00.000Z', locale: 'uk' };
    mocks.authorize.mockRejectedValueOnce(new AuthError('forbidden', 404));
    await expect(runForumRead('activity', input, new Headers())).rejects.toMatchObject({
      status: 404,
    });
    expect(mocks.count).not.toHaveBeenCalled();
    expect(await runForumRead('activity', input, new Headers())).toEqual({ count: 4 });
    expect(mocks.count).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'posts_forum',
        overrideAccess: false,
        where: {
          and: [
            { thread: { equals: 1 } },
            { createdAt: { greater_than: input.since } },
            { deletedAt: { exists: false } },
          ],
        },
      }),
    );
  });
  it.each([null, 'fan', 'vip', 'artist'])(
    'denies reactor identities to %s before querying them',
    async (role) => {
      mocks.actor = role ? { id: 8, roles: [role] } : null;
      await expect(
        runForumRead('reactors', { collection: 'threads', id: 1 }, new Headers()),
      ).rejects.toMatchObject({ status: 403 });
      expect(mocks.find).not.toHaveBeenCalled();
    },
  );
  it('authorizes a reply through its parent thread and returns only public author projections', async () => {
    mocks.reactions = [{ id: 10, user: { id: 7 } }];
    const result = await runForumRead(
      'reactors',
      { collection: 'posts_forum', id: 2 },
      new Headers(),
    );
    expect(result).toEqual({
      items: [{ id: 7, nickname: 'quiet_fan', isArtist: false, badges: [] }],
      nextCursor: null,
    });
    expect(JSON.stringify(result)).not.toContain('private');
    expect(mocks.byId).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'posts_forum', id: 2, overrideAccess: false }),
    );
    expect(mocks.authorize).toHaveBeenCalledWith(expect.anything(), expect.anything(), 1, 'ru');
  });
  it('binds reactor pagination to target and type, with bounded keyset queries', async () => {
    mocks.reactions = Array.from({ length: 21 }, (_, index) => ({ id: 100 - index, user: 7 }));
    const cursor = encodeCursor('reactors:threads:1:heart', [150]);
    const result = await runForumRead(
      'reactors',
      { collection: 'threads', id: 1, type: 'heart', cursor },
      new Headers(),
    );
    expect(result).toMatchObject({ nextCursor: encodeCursor('reactors:threads:1:heart', [81]) });
    expect(mocks.find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'reactions',
        limit: 21,
        select: { user: true },
        where: {
          and: [
            { targetCollection: { equals: 'threads' } },
            { targetId: { equals: 1 } },
            { type: { equals: 'heart' } },
            { id: { less_than: 150 } },
          ],
        },
      }),
    );
    await expect(
      runForumRead(
        'reactors',
        { collection: 'threads', id: 2, type: 'heart', cursor },
        new Headers(),
      ),
    ).rejects.toMatchObject({ status: 400 });
  });
});

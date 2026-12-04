import { describe, expect, it, vi } from 'vitest';

vi.mock('payload', () => ({
  createLocalReq: async (options: { req?: object; user?: object }) => ({
    ...options.req,
    user: options.user,
  }),
}));

import { mentionedNicknames, notifyForum } from './notifications';

import type { Payload } from 'payload';

type Row = Record<string, unknown> & { id: number };
type Options = {
  collection: string;
  id?: number;
  page?: number;
  overrideAccess?: boolean;
  req?: { transactionID?: string; user?: { id: number } };
  where?: Record<string, unknown>;
  data?: Record<string, unknown>;
};
const equals = (value: unknown) =>
  value && typeof value === 'object' ? Reflect.get(value, 'equals') : undefined;
function fixture(source: 'threads' | 'posts_forum' | 'reactions' = 'posts_forum') {
  const thread: Row = {
    id: 1,
    title: 'Песня после встречи',
    author: 8,
    status: 'visible',
    markdown: '',
  };
  const post: Row = {
    id: 2,
    author: { id: 7 },
    thread: { id: 1 },
    parent: { id: 3 },
    status: 'visible',
    markdown: '@reader_8 @reader_10',
  };
  const parent: Row = { id: 3, author: { id: 9 }, thread: 1, status: 'visible' };
  const reaction: Row = { id: 4, user: { id: 7 }, targetCollection: 'threads', targetId: 1 };
  thread.reactionsCount = 50;
  if (source === 'threads') {
    thread.author = 7;
    thread.markdown = '@reader_8';
  }
  const users: Record<number, Row> = Object.fromEntries(
    [7, 8, 9, 10, 11].map((id) => [
      id,
      {
        id,
        roles: ['fan'],
        locale: id === 8 ? 'uk' : 'ru',
        nickname: `reader_${id}`,
        email: 'private-email@example.invalid',
        telegramId: 'private-chat',
        blockedUsers: [],
        mutedThreads: [],
      },
    ]),
  );
  let subscriptions: Row[][] = [
    [
      { id: 31, user: { id: 8 } },
      { id: 32, user: 10 },
      { id: 33, user: 7 },
    ],
  ];
  let broadcasts: Row[][] = [[{ id: 7 }, { id: 8 }]];
  const current: Record<number, Record<string, unknown>> = {};
  const inaccessible = new Set<number>();
  const seen = new Set<string>();
  const mentions = new Set<number>();
  const created: Options[] = [];
  let missingRecord = false;
  let missingTarget = false;
  const find = vi.fn(async (options: Options) => {
    if (options.collection === 'notifications')
      return { docs: [], totalDocs: seen.has(String(equals(options.where?.dedupeKey))) ? 1 : 0 };
    if (options.collection === 'mentions')
      return {
        docs: [],
        totalDocs: mentions.has(Number(equals(options.where?.mentionedUser))) ? 1 : 0,
      };
    if (options.collection === 'threadSubscriptions') {
      const docs = subscriptions[(options.page ?? 1) - 1] ?? [];
      return { docs, hasNextPage: (options.page ?? 1) < subscriptions.length };
    }
    if (options.collection === 'users') {
      if (options.where?.nickname) {
        const names: unknown = Reflect.get(options.where.nickname as object, 'in');
        return {
          docs: Object.values(users).filter(
            (user) => Array.isArray(names) && names.includes(user.nickname),
          ),
        };
      }
      return {
        docs: broadcasts[(options.page ?? 1) - 1] ?? [],
        hasNextPage: (options.page ?? 1) < broadcasts.length,
      };
    }
    if (options.collection === 'threads' && options.overrideAccess === false)
      return {
        docs: inaccessible.has(Number(options.req?.user?.id)) ? [] : [thread],
        totalDocs: inaccessible.has(Number(options.req?.user?.id)) ? 0 : 1,
      };
    const id = Number(equals(options.where?.id));
    const row =
      options.collection === 'threads'
        ? thread
        : options.collection === 'posts_forum'
          ? id === 3
            ? parent
            : post
          : reaction;
    const missing =
      (options.collection === source &&
        id === (source === 'threads' ? 1 : source === 'posts_forum' ? 2 : 4) &&
        missingRecord) ||
      (source === 'reactions' && options.collection === reaction.targetCollection && missingTarget);
    return { docs: missing ? [] : [row], totalDocs: missing ? 0 : 1 };
  });
  const findByID = vi.fn(async (options: Options) => {
    if (options.collection === 'users')
      return {
        ...users[Number(options.id)],
        ...(options.req?.transactionID ? current[Number(options.id)] : {}),
      };
    if (options.collection === 'threads') return thread;
    return Number(options.id) === 3 ? parent : post;
  });
  const create = vi.fn(async (options: Options) => {
    created.push(options);
    if (options.collection === 'notifications') seen.add(String(options.data?.dedupeKey));
    if (options.collection === 'mentions') mentions.add(Number(options.data?.mentionedUser));
    return { id: created.length };
  });
  const execute = vi.fn().mockResolvedValue({ rows: [] });
  const beginTransaction = vi.fn().mockResolvedValue('tx');
  const commitTransaction = vi.fn().mockResolvedValue(undefined);
  const rollbackTransaction = vi.fn().mockResolvedValue(undefined);
  const sessions: Record<string, unknown> = { tx: { db: { execute } } };
  const payload = {
    find,
    findByID,
    create,
    db: { beginTransaction, sessions, commitTransaction, rollbackTransaction },
  } as unknown as Payload;
  return {
    payload,
    thread,
    post,
    parent,
    reaction,
    users,
    current,
    inaccessible,
    seen,
    mentions,
    created,
    find,
    findByID,
    create,
    execute,
    beginTransaction,
    commitTransaction,
    rollbackTransaction,
    sessions,
    subscriptions: (pages: Row[][]) => {
      subscriptions = pages;
    },
    broadcasts: (pages: Row[][]) => {
      broadcasts = pages;
    },
    missingRecord: () => {
      missingRecord = true;
    },
    missingTarget: () => {
      missingTarget = true;
    },
    run: () =>
      notifyForum(payload, source, source === 'threads' ? 1 : source === 'posts_forum' ? 2 : 4),
    notifications: () =>
      created.filter((row) => row.collection === 'notifications').map((row) => row.data),
  };
}

describe('forum notification recipient isolation', () => {
  it('deduplicates case-insensitive mentions and ignores short, overlong and embedded handles', () => {
    expect(
      mentionedNicknames('@Reader_8 @reader_8, @other_3. a@bad @ab @' + 'x'.repeat(31)),
    ).toEqual(['reader_8', 'other_3']);
    expect(mentionedNicknames('Без упоминаний.')).toEqual([]);
  });

  it('merges direct replies, parent replies, followers and mentions without notifying the actor', async () => {
    const test = fixture();
    await test.run();
    const recipients = test
      .notifications()
      .map((row) => `${row?.user}:${row?.type}`)
      .sort();
    expect(recipients).toEqual([
      '10:mention',
      '10:threadActivity',
      '8:mention',
      '8:reply',
      '9:reply',
    ]);
    expect(test.mentions).toEqual(new Set([8, 10]));
    expect(test.notifications().find((row) => row?.user === 8)).toMatchObject({
      groupKey: 'forum:1',
      payload: {
        locale: 'uk',
        href: '/uk/community/t/1-discussion',
        threadId: 1,
        postId: 2,
        actorId: 7,
      },
    });
    const serialized = JSON.stringify(test.created);
    expect(serialized).not.toContain('private-email');
    expect(serialized).not.toContain('private-chat');
  });

  it('replays a completed producer job without duplicating notifications or mention records', async () => {
    const test = fixture();
    await test.run();
    const size = test.created.length;
    await test.run();
    expect(test.created).toHaveLength(size);
    expect(test.rollbackTransaction).not.toHaveBeenCalled();
  });

  it('paginates followers and broadcasts while excluding the artist from her own release', async () => {
    const test = fixture();
    const actor = test.users[7];
    if (!actor) throw new Error('Missing fixture actor');
    actor.roles = ['artist'];
    test.subscriptions([[{ id: 31, user: 10 }], [{ id: 32, user: { id: 11 } }]]);
    test.broadcasts([
      [{ id: 7 }, { id: 8 }],
      [{ id: 9 }, { id: 11 }],
    ]);
    await test.run();
    expect(test.find).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'threadSubscriptions', page: 2, limit: 100 }),
    );
    expect(test.find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'users',
        page: 2,
        limit: 100,
        select: { nickname: true },
      }),
    );
    expect(
      test
        .notifications()
        .filter((row) => row?.type === 'release')
        .map((row) => Number(row?.user))
        .sort((left, right) => left - right),
    ).toEqual([8, 9, 11]);
    expect(test.notifications().some((row) => row?.user === 7)).toBe(false);
  });

  it.each([
    { bannedAt: '2040-01-01' },
    { deletedAt: '2040-01-01' },
    { anonymizedAt: '2040-01-01' },
    { blockedUsers: [{ id: 7 }] },
    { mutedThreads: [{ id: 1 }] },
  ])('does not queue a mention for an unavailable recipient: %j', async (patch) => {
    const test = fixture('threads');
    Object.assign(test.users[8] ?? {}, patch);
    await test.run();
    expect(test.beginTransaction).not.toHaveBeenCalled();
    expect(test.created).toEqual([]);
  });

  it.each([
    { deletedAt: '2040-01-01' },
    { anonymizedAt: '2040-01-01' },
    { blockedUsers: [7] },
    { mutedThreads: [1] },
  ])('rechecks changed privacy under the recipient lock: %j', async (patch) => {
    const test = fixture('threads');
    test.current[8] = patch;
    await test.run();
    expect(test.execute).toHaveBeenCalledTimes(2);
    expect(test.created).toEqual([]);
    expect(test.commitTransaction).toHaveBeenCalledWith('tx');
  });

  it('checks private thread visibility as the exact recipient before storing an outgoing reference', async () => {
    const test = fixture('threads');
    test.inaccessible.add(8);
    await test.run();
    expect(test.find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'threads',
        overrideAccess: false,
        req: expect.objectContaining({ user: expect.objectContaining({ id: 8 }) }),
        select: { title: true },
      }),
    );
    expect(test.created).toEqual([]);
  });

  it.each(['missing', 'deleted', 'unpublished', 'pending'] as const)(
    'does not fan out an unavailable source: %s',
    async (kind) => {
      const test = fixture();
      if (kind === 'missing') test.missingRecord();
      if (kind === 'deleted') test.post.deletedAt = '2040-01-01';
      if (kind === 'unpublished') test.thread.linkedPublished = false;
      if (kind === 'pending') test.post.status = 'pending';
      await test.run();
      expect(test.beginTransaction).not.toHaveBeenCalled();
      expect(test.created).toEqual([]);
    },
  );

  it('supports root replies and numeric relationship IDs without inventing a parent recipient', async () => {
    const test = fixture();
    test.post.author = 7;
    test.post.thread = 1;
    test.post.parent = null;
    test.thread.author = { id: 8 };
    await test.run();
    expect(test.notifications().some((row) => row?.user === 9)).toBe(false);
    expect(test.notifications().some((row) => row?.user === 8 && row.type === 'reply')).toBe(true);
  });
});

describe('forum reaction milestones and transactional delivery records', () => {
  it.each([
    [0, []],
    [9, []],
    [10, [10]],
    [49, [10]],
    [50, [10, 50]],
    [100, [10, 50, 100]],
  ])('stores only reached reaction milestones at %s reactions', async (count, thresholds) => {
    const test = fixture('reactions');
    test.thread.reactionsCount = count;
    await test.run();
    expect(
      test.notifications().map((row) => Reflect.get(row?.payload as object, 'milestone')),
    ).toEqual(thresholds);
    expect(test.notifications().map((row) => row?.dedupeKey)).toEqual(
      (thresholds as number[]).map((threshold) => `forum:reaction:threads:1:${threshold}:8`),
    );
  });

  it('retains the post source and owning thread for reply reaction milestones', async () => {
    const test = fixture('reactions');
    test.reaction.user = 8;
    test.reaction.targetCollection = 'posts_forum';
    test.reaction.targetId = 2;
    test.post.reactionsCount = 10;
    await test.run();
    expect(test.notifications()).toEqual([
      expect.objectContaining({
        user: 7,
        type: 'reaction',
        dedupeKey: 'forum:reaction:posts_forum:2:10:7',
        payload: expect.objectContaining({
          source: { collection: 'posts_forum', id: 2 },
          threadId: 1,
          milestone: 10,
        }),
      }),
    ]);
  });

  it.each(['unsupported', 'missing', 'deleted', 'pending', 'self'] as const)(
    'does not notify an unavailable or self reaction target: %s',
    async (kind) => {
      const test = fixture('reactions');
      if (kind === 'unsupported') test.reaction.targetCollection = 'fanUploads';
      if (kind === 'missing') test.missingTarget();
      if (kind === 'deleted') test.thread.deletedAt = '2040-01-01';
      if (kind === 'pending') test.thread.status = 'pending';
      if (kind === 'self') test.thread.author = 7;
      await test.run();
      expect(test.created).toEqual([]);
    },
  );

  it('never stores a notification when a transaction cannot start', async () => {
    const test = fixture('threads');
    test.beginTransaction.mockResolvedValue(null);
    await expect(test.run()).rejects.toThrow('require a transaction');
    expect(test.created).toEqual([]);
    expect(test.rollbackTransaction).not.toHaveBeenCalled();
  });

  it('rolls back a missing transaction session and preserves the job failure for retry', async () => {
    const test = fixture('threads');
    delete test.sessions.tx;
    await expect(test.run()).rejects.toThrow('transaction unavailable');
    expect(test.rollbackTransaction).toHaveBeenCalledWith('tx');
    expect(test.commitTransaction).not.toHaveBeenCalled();
  });

  it('rolls back failed persistence without claiming a completed notification', async () => {
    const test = fixture('threads');
    const failure = new Error('write unavailable');
    test.create.mockRejectedValue(failure);
    await expect(test.run()).rejects.toBe(failure);
    expect(test.rollbackTransaction).toHaveBeenCalledWith('tx');
    expect(test.commitTransaction).not.toHaveBeenCalled();
  });

  it('does not duplicate a preexisting mention when a new notification is created', async () => {
    const test = fixture();
    test.mentions.add(8);
    await test.run();
    expect(
      test.created.filter((row) => row.collection === 'mentions' && row.data?.mentionedUser === 8),
    ).toHaveLength(0);
    expect(test.notifications().some((row) => row?.user === 8 && row.type === 'mention')).toBe(
      true,
    );
  });
});

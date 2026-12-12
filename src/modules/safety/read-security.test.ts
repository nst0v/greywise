import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthError } from '@/modules/auth/errors';
import { lexicalText } from '@/testing/factories/content';

const guards = vi.hoisted(() => ({ role: vi.fn(), user: vi.fn() }));
vi.mock('@/modules/auth/guards', () => ({ requireRole: guards.role, requireUser: guards.user }));

import { safetyContext, safetyMine, safetyQueue, safetyTemplates } from './read';

import type { User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

type Row = Record<string, unknown> & { id: number };
type Options = { collection: string; id?: number; where?: Record<string, unknown> };
let actor: Row | undefined;
let records: Record<string, Row[]>;
let target: Row;
const find = vi.fn(async (options: Options) => ({
  docs: records[options.collection] ?? [],
  hasNextPage: options.collection === 'appeals',
}));
const byId = vi.fn(async ({ collection, id }: Options) =>
  collection === 'users'
    ? {
        ...(id === 10 ? target : {}),
        id: id === 10 ? 10 : 8,
        nickname: 'reader',
        email: 'private-email',
        telegramId: 'private-chat',
        createdAt: '2026-01-01',
        mutedUntil: null,
        bannedAt: null,
        shadowBannedAt: null,
      }
    : target,
);
const create = vi.fn(async () => ({ id: 200 }));
const payload = { find, findByID: byId, create } as unknown as Payload;
let req: PayloadRequest;
const headers = new Headers();
beforeEach(() => {
  vi.clearAllMocks();
  actor = { id: 7, roles: ['moderator'] };
  records = {};
  target = {
    id: 10,
    author: 8,
    markdown: 'Visible text',
    status: 'pending',
    createdAt: '2026-12-01',
    email: 'private-email',
    originalKey: 'private-object',
  };
  req = { context: {}, payload, user: actor } as unknown as PayloadRequest;
  guards.role.mockImplementation(async (_headers: Headers, roles: string[]) => {
    if (!actor) throw new AuthError('credentials', 401);
    if (!Array.isArray(actor.roles) || !actor.roles.some((role: string) => roles.includes(role)))
      throw new AuthError('forbidden', 403);
    return { payload, req, user: actor as unknown as User };
  });
  guards.user.mockImplementation(async () => {
    if (!actor) throw new AuthError('credentials', 401);
    return { payload, req, user: actor as unknown as User };
  });
});

describe('moderation queue and private context projections', () => {
  it.each([undefined, 'fan', 'vip'])(
    'requires staff for queues, templates and private context: %s',
    async (role) => {
      actor = role ? { id: 7, roles: [role] } : undefined;
      for (const run of [
        () => safetyQueue(headers, {}),
        () => safetyTemplates(headers, 'uk'),
        () => safetyContext(headers, { collection: 'users', id: 8 }),
      ])
        await expect(run()).rejects.toMatchObject({ status: role ? 403 : 401 });
      expect(find).not.toHaveBeenCalled();
      expect(byId).not.toHaveBeenCalled();
      expect(create).not.toHaveBeenCalled();
    },
  );
  it('rejects invalid pagination, target types and extra input fields before private reads', async () => {
    for (const input of [{ page: 0 }, { kind: 'private' }, { reporter: 8 }])
      await expect(safetyQueue(headers, input)).rejects.toMatchObject({ status: 400 });
    for (const input of [
      { collection: 'payments', id: 8 },
      { collection: 'users', id: 0 },
    ])
      await expect(safetyContext(headers, input)).rejects.toMatchObject({ status: 400 });
    expect(guards.role).not.toHaveBeenCalled();
  });
  it.each(['moderator', 'artist', 'admin'])(
    'projects reports without reporter identities for %s',
    async (role) => {
      actor = { id: 7, roles: [role] };
      records.reports = [
        {
          id: 10,
          targetCollection: 'threads',
          targetId: 20,
          reporter: 999,
          reporterEmail: 'private-email',
          details: null,
          reason: 'spam',
          priorityRank: null,
          status: 'pending',
          createdAt: '2026-12-01',
        },
      ];
      const result = await safetyQueue(headers, {
        page: 2,
        kind: 'reports',
        reason: 'spam',
        status: 'reviewing',
      });
      expect(result).toMatchObject({
        page: 2,
        docs: [
          {
            collection: 'threads',
            id: 20,
            reportId: 10,
            summary: '',
            reason: 'spam',
            priority: 2,
            status: 'pending',
          },
        ],
      });
      expect(JSON.stringify(result)).not.toMatch(/reporter|private-email/);
      expect(find).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'reports',
          overrideAccess: false,
          limit: 25,
          page: 2,
          sort: ['priorityRank', 'createdAt', 'id'],
          where: { status: { equals: 'reviewing' }, reason: { equals: 'spam' } },
        }),
      );
    },
  );
  it('requires a different appeal reviewer and does not expose the original moderator identity', async () => {
    records.appeals = [
      { id: 10, action: { id: 1 }, user: 100, message: 'Please review', status: 'pending' },
      { id: 11, action: 2 },
      { id: 12, action: 3 },
    ];
    records.moderationActions = [
      {
        id: 1,
        moderator: 7,
        reason: 'Decision',
        targetCollection: 'threads',
        targetId: 20,
        email: 'private-email',
      },
      { id: 2, moderator: { id: 8 }, reason: 'Other decision' },
    ];
    const result = await safetyQueue(headers, { kind: 'appeals' });
    expect(result.docs.map((row) => ('canReview' in row ? row.canReview : undefined))).toEqual([
      false,
      true,
      false,
    ]);
    expect(result).toMatchObject({
      hasNextPage: true,
      docs: [
        {
          id: 10,
          action: 1,
          originalReason: 'Decision',
          originalCollection: 'threads',
          originalTargetId: 20,
        },
        { id: 11, action: 2 },
        { id: 12, action: 3 },
      ],
    });
    expect(JSON.stringify(result)).not.toContain('private-email');
  });
  it('merges hidden/pending queues by urgency and submission time without broadening access', async () => {
    records.threads = [
      {
        id: 1,
        markdown: null,
        moderationPriority: 1,
        createdAt: '2026-12-02',
        moderationReasons: ['review'],
      },
    ];
    records.posts_forum = [{ id: 2, moderationPriority: null, createdAt: '2026-12-03' }];
    records.fanUploads = [{ id: 3, caption: null, moderationPriority: 1, createdAt: '2026-12-01' }];
    records.chatMessages = [
      { id: 4, text: 'Message', moderationPriority: 1, createdAt: '2026-12-03' },
    ];
    records.fanQuestions = [
      { id: 5, body: 'Question', moderationPriority: 1, createdAt: '2026-12-04' },
    ];
    find.mockResolvedValueOnce({ docs: records.threads ?? [], hasNextPage: true });
    const result = await safetyQueue(headers, { kind: 'content', page: 3 });
    expect(result.hasNextPage).toBe(true);
    expect(result.docs.map((row) => row.id)).toEqual([3, 1, 4, 5, 2]);
    expect(result.docs.map((row) => ('summary' in row ? row.summary : undefined))).toEqual([
      '',
      '',
      'Message',
      'Question',
      '',
    ]);
    for (const [options] of find.mock.calls)
      expect(options).toMatchObject({ overrideAccess: false, depth: 0, page: 3, limit: 25 });
  });
  it.each(['users', 'threads', 'posts_forum', 'fanUploads'] as const)(
    'audits a private %s view and returns only the approved context projection',
    async (collection) => {
      target = {
        ...target,
        title: 'Topic',
        ...(collection === 'users'
          ? { bio: 'Profile biography' }
          : collection === 'fanUploads'
            ? { textBody: 'Fan text', processingStatus: 'ready', kind: 'video' }
            : {
                body: lexicalText('Lexical text'),
                markdown: null,
                images: [5, { id: 6 }],
                ...(collection === 'posts_forum' ? { thread: { id: 30 } } : {}),
              }),
      };
      if (collection === 'users' || collection === 'fanUploads') delete target.markdown;
      records.posts_forum = [
        {
          id: 20,
          markdown: null,
          body: lexicalText('History text'),
          status: 'visible',
          createdAt: '2026-11-01',
          email: 'private-email',
        },
      ];
      records.reports = [
        { id: 30, reason: 'spam', details: 'Reason', status: 'pending', reporter: 99 },
      ];
      records.moderationActions = [{ id: 40, action: 'warn', reason: 'Decision', moderator: 99 }];
      const result = await safetyContext(headers, { collection, id: 10, locale: 'uk' });
      expect(req.context.safetyMutation).toBe(true);
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'privateDataViews',
          overrideAccess: false,
          data: {
            moderator: 7,
            targetUser: collection === 'users' ? 10 : 8,
            purpose: 'moderation-context',
          },
        }),
      );
      expect(byId).toHaveBeenCalledWith(
        expect.objectContaining({
          collection,
          id: 10,
          overrideAccess: collection === 'users',
          depth: 0,
        }),
      );
      expect(result.target.body).toBe(
        collection === 'users'
          ? 'Profile biography'
          : collection === 'fanUploads'
            ? 'Fan text'
            : 'Lexical text',
      );
      expect(JSON.stringify(result)).not.toMatch(
        /private-email|private-chat|private-object|reporter|moderator/,
      );
      expect(result.history).toMatchObject([{ id: 20, body: 'History text' }]);
      if (collection === 'threads' || collection === 'posts_forum')
        expect(result.target.images).toHaveLength(2);
      else if (collection === 'fanUploads')
        expect(result.target.images[0]).toContain('variant=poster');
      else expect(result.target.images).toEqual([]);
      if (collection === 'posts_forum')
        expect(find).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { thread: { equals: 30 }, createdAt: { less_than_equal: target.createdAt } },
          }),
        );
    },
  );
  it('handles incomplete text/media evidence without exposing quarantined fan originals', async () => {
    target = {
      id: 10,
      author: 8,
      textBody: null,
      caption: 'Caption',
      processingStatus: 'pending',
      kind: 'image',
      createdAt: '2026-12-01',
      originalKey: 'private-object',
    };
    const pending = await safetyContext(headers, { collection: 'fanUploads', id: 10 });
    expect(pending.target).toMatchObject({ body: 'Caption', images: [], status: null });
    target = {
      id: 10,
      author: 8,
      processingStatus: 'ready',
      kind: 'image',
      createdAt: '2026-12-01',
    };
    expect(
      (await safetyContext(headers, { collection: 'fanUploads', id: 10 })).target.images[0],
    ).toContain('variant=800');
  });
  it('lists localized templates with access checks and no locale fallback', async () => {
    records.moderationTemplates = [
      { id: 1, title: 'Відповідь', body: 'Текст', privateNotes: 'private' },
    ];
    expect(await safetyTemplates(headers, 'uk')).toEqual({
      docs: [{ id: 1, title: 'Відповідь', body: 'Текст' }],
    });
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        locale: 'uk',
        fallbackLocale: false,
        overrideAccess: false,
        limit: 100,
      }),
    );
  });
});

describe('member safety ledger projection', () => {
  it('requires a current account and accepts only bounded pagination', async () => {
    actor = undefined;
    await expect(safetyMine(headers)).rejects.toMatchObject({ status: 401 });
    await expect(safetyMine(headers, { page: 0 })).rejects.toMatchObject({ status: 400 });
    expect(find).not.toHaveBeenCalled();
  });
  it('keeps every query scoped to the current member and excludes private moderation/reporter identities', async () => {
    actor = { id: 7, roles: ['fan'] };
    records.reports = [
      { id: 1, status: 'resolved', resolution: null, reason: 'spam', reporter: 99 },
    ];
    records.appeals = [
      { id: 2, action: { id: 3 }, status: 'pending', resolution: 'Reply', decidedBy: 99 },
    ];
    records.moderationActions = [
      { id: 3, action: 'warn', reason: 'Decision', moderator: 99, previousState: 'private' },
    ];
    const result = await safetyMine(headers, { page: 2 });
    expect(result).toMatchObject({
      page: 2,
      hasNextPage: true,
      reports: [{ id: 1, resolution: null }],
      appeals: [{ id: 2, action: 3, resolution: 'Reply' }],
      actions: [{ id: 3, action: 'warn' }],
    });
    expect(JSON.stringify(result)).not.toMatch(
      /reporter|moderator|decidedBy|previousState|private/,
    );
    expect(find.mock.calls.map(([options]) => options)).toMatchObject([
      { collection: 'reports', overrideAccess: false, where: { reporter: { equals: 7 } } },
      { collection: 'appeals', overrideAccess: false, where: { user: { equals: 7 } } },
      {
        collection: 'moderationActions',
        overrideAccess: true,
        where: { targetUser: { equals: 7 } },
      },
    ]);
  });
});

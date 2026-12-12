import { beforeEach, describe, expect, it, vi } from 'vitest';

import { env } from '@/lib/env';
import { AuthError } from '@/modules/auth/errors';
import { reportReasons } from '@/modules/schema/community-constants';

const mocks = vi.hoisted(() => ({ enabled: vi.fn(), authorize: vi.fn() }));
vi.mock('@/config/features', () => ({ isEnabled: mocks.enabled }));
vi.mock('@/modules/forum/interactions', () => ({ authorizeForumTarget: mocks.authorize }));

import { createSafetyReport, reportLink } from './report';
import { reportSchema } from './schemas';

import type { ForumWriteContext } from '@/modules/forum/transaction';

function fixture() {
  const target: Record<string, unknown> = {
    id: 8,
    status: 'approved',
    privacy: { publicProfile: true },
    email: 'private@example.invalid',
  };
  const findByID = vi.fn(async () => target);
  const find = vi.fn().mockResolvedValue({ docs: [] });
  const create = vi.fn().mockResolvedValue({ id: 100 });
  const execute = vi.fn().mockResolvedValue({ rows: [] });
  const req = { context: {}, transactionID: 'owned-transaction' };
  const payload = { findByID, find, create };
  const context = {
    payload,
    req,
    user: { id: 7 },
    db: { execute },
  } as unknown as ForumWriteContext;
  return { context, payload, req, target, findByID, find, create, execute };
}
const input = (
  collection:
    | 'threads'
    | 'posts_forum'
    | 'fanUploads'
    | 'users'
    | 'chatMessages'
    | 'fanQuestions' = 'threads',
) =>
  reportSchema.parse({
    collection,
    id: 8,
    reason: 'privacy',
    details: 'Скрыть чужой адрес.',
    locale: 'uk',
  });
beforeEach(() => {
  vi.clearAllMocks();
  mocks.enabled.mockReturnValue(true);
  mocks.authorize.mockResolvedValue({ id: 8 });
});

describe('safety report target authorization and privacy', () => {
  it.each(['fanQuestions', 'chatMessages'] as const)(
    'reports only visible %s through viewer access',
    async (collection) => {
      const f = fixture();
      f.target.status = 'pending';
      await expect(createSafetyReport(f.context, input(collection))).rejects.toMatchObject({
        status: 404,
      });
      expect(f.create).not.toHaveBeenCalled();
      f.target.status = 'visible';
      await expect(createSafetyReport(f.context, input(collection))).resolves.toMatchObject({
        ok: true,
      });
      expect(f.findByID).toHaveBeenCalledWith(
        expect.objectContaining({ collection, overrideAccess: false }),
      );
    },
  );
  it.each(['threads', 'posts_forum'] as const)(
    'uses the viewer forum authorization for %s',
    async (collection) => {
      const test = fixture();
      await expect(createSafetyReport(test.context, input(collection))).resolves.toEqual({
        ok: true,
        id: 100,
      });
      expect(mocks.authorize).toHaveBeenCalledWith(test.context, collection, 8, 'uk');
      expect(test.findByID).not.toHaveBeenCalled();
      expect(test.find).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'reports',
          req: test.req,
          overrideAccess: false,
          limit: 1,
          where: {
            reporter: { equals: 7 },
            targetCollection: { equals: collection },
            targetId: { equals: 8 },
            status: { in: ['pending', 'reviewing'] },
          },
        }),
      );
      expect(test.req.context).toEqual({ safetyMutation: true });
      expect(test.execute.mock.invocationCallOrder[0]).toBeLessThan(
        test.find.mock.invocationCallOrder[0] ?? 0,
      );
    },
  );

  it.each(['threads', 'posts_forum', 'fanUploads'] as const)(
    'refuses disabled %s before reading private data or creating a report',
    async (collection) => {
      const test = fixture();
      mocks.enabled.mockReturnValue(false);
      await expect(createSafetyReport(test.context, input(collection))).rejects.toMatchObject({
        status: 404,
      });
      expect(test.findByID).not.toHaveBeenCalled();
      expect(mocks.authorize).not.toHaveBeenCalled();
      expect(test.execute).not.toHaveBeenCalled();
      expect(test.create).not.toHaveBeenCalled();
    },
  );

  it('propagates a rejected forum authorization without creating a moderation record', async () => {
    const test = fixture();
    const denied = new AuthError('forbidden', 403);
    mocks.authorize.mockRejectedValue(denied);
    await expect(createSafetyReport(test.context, input())).rejects.toBe(denied);
    expect(test.execute).not.toHaveBeenCalled();
    expect(test.create).not.toHaveBeenCalled();
  });

  it.each([
    { status: 'pending' },
    { status: 'rejected' },
    { deletedAt: '2040-01-01' },
    { isAdult: true },
  ])('does not expose an unavailable fan upload through reports: %j', async (patch) => {
    const test = fixture();
    Object.assign(test.target, patch);
    await expect(createSafetyReport(test.context, input('fanUploads'))).rejects.toMatchObject({
      status: 404,
    });
    expect(test.findByID).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'fanUploads',
        id: 8,
        req: test.req,
        overrideAccess: false,
        depth: 0,
      }),
    );
    expect(test.create).not.toHaveBeenCalled();
  });

  it.each([
    { deletedAt: '2040-01-01' },
    { anonymizedAt: '2040-01-01' },
    { bannedAt: '2040-01-01' },
    { privacy: { publicProfile: false } },
    { privacy: undefined },
  ])('keeps unavailable profiles unreportable: %j', async (patch) => {
    const test = fixture();
    Object.assign(test.target, patch);
    await expect(createSafetyReport(test.context, input('users'))).rejects.toMatchObject({
      status: 404,
    });
    expect(test.findByID).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'users',
        select: { privacy: true, deletedAt: true, anonymizedAt: true, bannedAt: true },
      }),
    );
    expect(test.create).not.toHaveBeenCalled();
  });

  it.each(['fanUploads', 'users'] as const)(
    'allows an available %s target while persisting only allowlisted report fields',
    async (collection) => {
      const test = fixture();
      await createSafetyReport(test.context, input(collection));
      expect(test.create).toHaveBeenCalledWith({
        collection: 'reports',
        req: test.req,
        overrideAccess: false,
        depth: 0,
        data: {
          reporter: 7,
          targetCollection: collection,
          targetId: 8,
          reason: 'privacy',
          details: 'Скрыть чужой адрес.',
          locale: 'uk',
          status: 'pending',
          priority: 'normal',
          priorityRank: 2,
        },
      });
      expect(JSON.stringify(test.create.mock.calls)).not.toContain('private@example.invalid');
    },
  );

  it.each(reportReasons)('assigns the documented priority for %s', async (reason) => {
    const test = fixture();
    await createSafetyReport(test.context, { ...input(), reason });
    const urgent = reason === 'hate' || reason === 'harassment';
    expect(test.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          priority: urgent ? 'urgent' : 'normal',
          priorityRank: urgent ? 1 : 2,
        }),
      }),
    );
  });

  it('reuses an open report after locking its member and target scope', async () => {
    const test = fixture();
    test.find.mockResolvedValue({ docs: [{ id: 51 }] });
    await expect(createSafetyReport(test.context, input())).resolves.toEqual({ ok: true, id: 51 });
    expect(test.execute).toHaveBeenCalledOnce();
    expect(test.create).not.toHaveBeenCalled();
  });

  it('propagates database failures for the transaction owner to roll back', async () => {
    const test = fixture();
    const failure = new Error('transaction unavailable');
    test.execute.mockRejectedValue(failure);
    await expect(createSafetyReport(test.context, input())).rejects.toBe(failure);
    expect(test.find).not.toHaveBeenCalled();
    expect(test.create).not.toHaveBeenCalled();
  });
});

describe('report links stay on canonical public targets', () => {
  it.each([
    '/ru/community/t/8-song',
    '/uk/community/t/8/',
    '/ru/fans/videos/8',
    '/uk/fans/videos/8/',
  ])('resolves %s through the same target authorization', async (url) => {
    const test = fixture();
    await expect(reportLink(test.context, { ...input(), url })).resolves.toEqual({
      ok: true,
      id: 100,
    });
    expect(test.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          targetCollection: url.includes('/videos/') ? 'fanUploads' : 'threads',
          targetId: 8,
        }),
      }),
    );
  });

  it('accepts a canonical absolute link with query and fragment without carrying them into report data', async () => {
    const test = fixture();
    const url = new URL('/uk/community/t/8-song?token=private#reply', env.NEXT_PUBLIC_SITE_URL)
      .href;
    await reportLink(test.context, { ...input(), url });
    expect(JSON.stringify(test.create.mock.calls)).not.toContain('private');
  });

  it('decodes an exact profile nickname and rechecks public profile availability', async () => {
    const test = fixture();
    test.find.mockResolvedValueOnce({ docs: [{ id: 8 }] }).mockResolvedValue({ docs: [] });
    await reportLink(test.context, { ...input(), url: '/uk/fans/reader%5F8' });
    expect(test.find).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        collection: 'users',
        overrideAccess: true,
        limit: 1,
        select: { nickname: true },
        where: { nickname: { equals: 'reader_8' } },
      }),
    );
    expect(test.findByID).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'users', id: 8 }),
    );
  });

  it.each([
    'https://outside.invalid/ru/community/t/8',
    '//outside.invalid/ru/fans/videos/8',
    'javascript:alert(1)',
    'http://[',
    '/ru/fans/%E0%A4%A',
    '/ru/admin',
    '/en/community/t/8',
    '/uk/community/t/8/more',
    '/uk/fans/missing',
  ])('rejects unsupported or external link %s', async (url) => {
    const test = fixture();
    await expect(reportLink(test.context, { ...input(), url })).rejects.toMatchObject({
      code: 'validation',
      status: 400,
    });
    expect(test.create).not.toHaveBeenCalled();
    expect(mocks.authorize).not.toHaveBeenCalled();
  });

  it.each([{ reporter: 999 }, { priority: 'urgent' }, { status: 'resolved' }, { targetId: 9 }])(
    'rejects mass assignment at the parsed report boundary: %j',
    (extra) => {
      expect(reportSchema.safeParse({ ...input(), ...extra }).success).toBe(false);
    },
  );
});

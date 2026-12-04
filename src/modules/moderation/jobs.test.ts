import { beforeEach, describe, expect, it, vi } from 'vitest';

import { imageModerator } from './image';
import { moderationTasks } from './jobs';

import type { PayloadRequest } from 'payload';

vi.mock('payload', async (importOriginal) => {
  const actual = await importOriginal<typeof import('payload')>();
  return {
    ...actual,
    createLocalReq: vi.fn(({ req }: { req: PayloadRequest }) => Promise.resolve(req)),
  };
});
const fingerprint = 'a'.repeat(64);
const document = {
  id: 1,
  status: 'pending',
  moderationFingerprint: fingerprint,
  moderationApprovedAt: null,
  images: [2],
  moderationPriority: 3,
};
function context(doc: object | undefined = document) {
  const update = vi.fn();
  const db = {
    beginTransaction: vi.fn().mockResolvedValue('tx'),
    commitTransaction: vi.fn(),
    rollbackTransaction: vi.fn(),
    sessions: { tx: { db: { execute: vi.fn() } } },
  };
  return {
    payload: { db, find: vi.fn().mockResolvedValue({ docs: doc ? [doc] : [] }), update },
    update,
    db,
  };
}
async function run(
  ctx: ReturnType<typeof context>,
  input: unknown = { collection: 'threads', recordId: 1, fingerprint },
) {
  const handler = moderationTasks[0]?.handler;
  if (typeof handler !== 'function') throw new Error('Missing moderation task.');
  return handler({ input, req: { payload: ctx.payload } } as Parameters<typeof handler>[0]);
}
beforeEach(() => vi.restoreAllMocks());
describe('asynchronous image moderation', () => {
  it('keeps content pending when the provider is unavailable and never bans', async () => {
    const ctx = context();
    await run(ctx);
    expect(ctx.update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'threads',
        data: expect.objectContaining({ status: 'pending' }),
      }),
    );
    expect(ctx.db.commitTransaction).toHaveBeenCalledOnce();
  });
  it('hides an unsafe image with priority one', async () => {
    vi.spyOn(imageModerator, 'check').mockResolvedValue('unsafe');
    const ctx = context();
    await run(ctx);
    expect(ctx.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'hidden', moderationPriority: 1 }),
      }),
    );
  });
  it('does not undo a human approval or apply stale/deleted work', async () => {
    for (const doc of [
      { ...document, moderationApprovedAt: new Date().toISOString(), status: 'visible' },
      { ...document, moderationFingerprint: 'b'.repeat(64) },
      { ...document, deletedAt: new Date().toISOString() },
      undefined,
    ]) {
      const ctx = context(doc);
      if (doc === undefined) ctx.payload.find.mockResolvedValue({ docs: [] });
      await run(ctx);
      expect(ctx.update).not.toHaveBeenCalled();
    }
  });
  it('rejects forged job input before touching the database', async () => {
    const ctx = context();
    await expect(run(ctx, { collection: 'users', recordId: 1, fingerprint })).rejects.toThrow();
    expect(ctx.db.beginTransaction).not.toHaveBeenCalled();
  });
});

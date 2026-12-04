import { describe, expect, it, vi } from 'vitest';

vi.mock('payload', () => ({
  createLocalReq: async (options: { req?: object; user?: object }) => ({
    ...options.req,
    user: options.user,
  }),
}));

import { notifyForum } from './notifications';

import type { Payload } from 'payload';

function fixture(current: {
  blockedUsers?: number[];
  mutedThreads?: number[];
  bannedAt?: string;
  locale?: string;
}) {
  const thread = {
    id: 1,
    title: 'Пісня',
    author: 7,
    markdown: '@reader_3 слухай',
    status: 'visible',
  };
  const recipient = { id: 8, roles: ['fan'], locale: 'ru', blockedUsers: [], mutedThreads: [] };
  let reads = 0;
  const findByID = vi.fn().mockImplementation(async ({ id }: { id: number }) => {
    if (id === 7) return { id: 7, roles: ['fan'] };
    return ++reads === 1 ? recipient : { ...recipient, ...current };
  });
  const find = vi.fn().mockImplementation(async ({ collection }: { collection: string }) => {
    if (collection === 'threads') return { docs: [thread], totalDocs: 1 };
    if (collection === 'users') return { docs: [{ id: 8, nickname: 'reader_3' }] };
    return { docs: [], totalDocs: 0 };
  });
  const execute = vi.fn().mockResolvedValue({ rows: [] });
  const create = vi.fn();
  const commitTransaction = vi.fn();
  const payload = {
    find,
    findByID,
    create,
    db: {
      beginTransaction: vi.fn().mockResolvedValue('tx'),
      sessions: { tx: { db: { execute } } },
      commitTransaction,
      rollbackTransaction: vi.fn(),
    },
  } as unknown as Payload;
  return { payload, create, execute, commitTransaction };
}
describe('notification safety preference races', () => {
  it.each([{ blockedUsers: [7] }, { mutedThreads: [1] }, { bannedAt: '2026-12-04T00:00:00Z' }])(
    'rechecks current recipient preferences under the account lock',
    async (current) => {
      const { payload, create, execute, commitTransaction } = fixture(current);
      await notifyForum(payload, 'threads', 1);
      expect(execute).toHaveBeenCalledTimes(2);
      expect(create).not.toHaveBeenCalled();
      expect(commitTransaction).toHaveBeenCalledWith('tx');
    },
  );
  it('uses the current recipient locale when the notification is still allowed', async () => {
    const { payload, create } = fixture({ locale: 'uk' });
    await notifyForum(payload, 'threads', 1);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'notifications',
        data: expect.objectContaining({ payload: expect.objectContaining({ locale: 'uk' }) }),
      }),
    );
  });
});

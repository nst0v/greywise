import { describe, expect, it, vi } from 'vitest';

import { syncContentThread } from './content-threads';
import { forumCategories, seedForumCategories } from './seed';

import type { Payload, PayloadRequest } from 'payload';

const deletedAt = '2026-12-04T10:00:00.000Z';

describe('deleted default forum categories', () => {
  it('does not reseed or restore a category retained in trash', async () => {
    const find = vi.fn(async (_input: { trash?: boolean }) => ({
      docs: [{ id: 3, deletedAt }],
      totalDocs: 1,
    }));
    const create = vi.fn();
    const update = vi.fn();
    await seedForumCategories({ find, create, update } as unknown as Payload);
    expect(find).toHaveBeenCalledTimes(forumCategories.length);
    expect(find.mock.calls.every(([input]) => input.trash === true)).toBe(true);
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it.each([deletedAt, null])(
    'keeps publication valid when the matching category has deletedAt=%s',
    async (categoryDeletedAt) => {
      const execute = vi.fn(async () => ({ rows: [] }));
      const find = vi.fn(async ({ collection }: { collection: string }) => ({
        docs: collection === 'forumCategories' ? [{ id: 3, deletedAt: categoryDeletedAt }] : [],
      }));
      const create = vi.fn(async () => ({ id: 10 }));
      const payload = {
        db: { sessions: { '1': { db: { execute } } } },
        find,
        findByID: vi.fn(async () => ({ id: 4, title: 'Editorial fixture', _status: 'published' })),
        create,
      } as unknown as Payload;
      const req = { transactionID: 1, context: {}, user: { id: 8 } } as PayloadRequest;
      const result = await syncContentThread(payload, req, 'posts', 4);
      expect(find).toHaveBeenCalledTimes(2);
      expect(find).toHaveBeenCalledWith(
        expect.objectContaining({ collection: 'forumCategories', trash: true }),
      );
      if (categoryDeletedAt) {
        expect(result).toBeNull();
        expect(create).not.toHaveBeenCalled();
      } else {
        expect(result).toMatchObject({ id: 10 });
        expect(create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ category: 3, linkedCollection: 'posts', linkedId: 4 }),
          }),
        );
      }
    },
  );
});

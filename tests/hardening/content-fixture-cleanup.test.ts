import { beforeEach, describe, expect, it, vi } from 'vitest';

import { cleanupContentFixture } from '../helpers/content-fixture-cleanup';

import type { Payload } from 'payload';

const roots = [
  { collection: 'users' as const, id: 189 },
  { collection: 'videos' as const, id: 8 },
];
const actor = { id: 189, email: 'demo-artist-ru-123456789@greywiese.invalid', roles: ['artist'] };
const thread = { id: 126, author: 189, linkedCollection: 'videos', linkedId: 8 };
const find = vi.fn();
const count = vi.fn();
const remove = vi.fn();
const payload = { find, count, delete: remove } as unknown as Payload;
beforeEach(() => {
  vi.clearAllMocks();
  find.mockImplementation(async ({ collection }: { collection: string }) => ({
    docs: collection === 'users' ? [actor] : [thread],
    hasNextPage: false,
  }));
  count.mockResolvedValue({ totalDocs: 0 });
  remove.mockResolvedValue({ docs: [] });
});

describe('exact synthetic content cleanup', () => {
  it('audits participation before deleting the automatic thread, then skips missing roots through exact-id deletion', async () => {
    await cleanupContentFixture(payload, roots);
    expect(remove.mock.calls.map((call) => call[0])).toEqual([
      { collection: 'threads', id: 126, overrideAccess: true },
      { collection: 'videos', where: { id: { equals: 8 } }, overrideAccess: true, trash: true },
      { collection: 'users', where: { id: { equals: 189 } }, overrideAccess: true, trash: true },
    ]);
    expect(Math.max(...count.mock.invocationCallOrder)).toBeLessThan(
      Math.min(...remove.mock.invocationCallOrder),
    );
    expect(roots[0]?.collection).toBe('users');
  });
  it.each([
    'posts_forum',
    'threadSubscriptions',
    'postRevisions',
    'reports',
    'reactions',
    'favorites',
    'eventAttendance',
  ])('preserves every record when %s contains participation', async (collection) => {
    count.mockImplementation(async (input: { collection: string }) => ({
      totalDocs: input.collection === collection ? 1 : 0,
    }));
    await expect(cleanupContentFixture(payload, roots)).rejects.toThrow('participation');
    expect(remove).not.toHaveBeenCalled();
  });
  it.each([
    { ...thread, author: 190 },
    { ...thread, linkedId: 9 },
    { ...thread, linkedCollection: undefined },
  ])('refuses a discussion whose author or source is not owned', async (foreign) => {
    find.mockResolvedValueOnce({ docs: [actor] }).mockResolvedValueOnce({ docs: [foreign] });
    await expect(cleanupContentFixture(payload, roots)).rejects.toThrow('owned fixture graph');
    expect(remove).not.toHaveBeenCalled();
  });
  it('refuses a real identity or a truncated discussion listing', async () => {
    find.mockResolvedValueOnce({ docs: [{ ...actor, email: 'owner@example.invalid' }] });
    await expect(cleanupContentFixture(payload, roots)).rejects.toThrow('unverified');
    find
      .mockResolvedValueOnce({ docs: [actor] })
      .mockResolvedValueOnce({ docs: [thread], hasNextPage: true });
    await expect(cleanupContentFixture(payload, roots)).rejects.toThrow('owned fixture graph');
    expect(remove).not.toHaveBeenCalled();
  });
  it('accepts a failed creation with no records and refuses a manifest without an artist', async () => {
    await cleanupContentFixture(payload, []);
    expect(find).not.toHaveBeenCalled();
    await expect(cleanupContentFixture(payload, [{ collection: 'videos', id: 8 }])).rejects.toThrow(
      'exact synthetic artist',
    );
    expect(remove).not.toHaveBeenCalled();
  });
});

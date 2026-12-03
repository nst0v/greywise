import { describe, expect, it, vi } from 'vitest';

import { readEpisodeBody } from './access';

import type { FieldAccess } from 'payload';

const args = (
  user: unknown,
  preview: boolean,
  find = vi.fn().mockResolvedValue({ totalDocs: 0 }),
) =>
  ({
    req: { user, context: {}, payload: { find } },
    doc: { id: 8 },
    siblingData: { isFreePreview: preview },
  }) as unknown as Parameters<FieldAccess>[0];

describe('schema course episode access', () => {
  it('allows free previews and staff, and denies an anonymous paid lesson', async () => {
    expect(await readEpisodeBody(args(null, true))).toBe(true);
    expect(await readEpisodeBody(args({ id: 1, roles: ['artist'] }, false))).toBe(true);
    expect(await readEpisodeBody(args(null, false))).toBe(false);
    expect(
      await readEpisodeBody(
        args({ id: 2, roles: ['fan'], bannedAt: '2026-01-01T00:00:00Z' }, false),
      ),
    ).toBe(false);
  });
  it('reuses one enrollment query across the course episodes', async () => {
    const find = vi.fn().mockResolvedValue({ totalDocs: 1 });
    const request = args({ id: 2, roles: ['fan'] }, false, find);
    expect(await Promise.all([readEpisodeBody(request), readEpisodeBody(request)])).toEqual([
      true,
      true,
    ]);
    expect(find).toHaveBeenCalledTimes(1);
  });
  it('requires an active enrollment rather than a VIP role', async () => {
    const find = vi.fn().mockResolvedValue({ totalDocs: 0 });
    expect(await readEpisodeBody(args({ id: 2, roles: ['vip'] }, false, find))).toBe(false);
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'courseEnrollments',
        overrideAccess: false,
        depth: 0,
        limit: 1,
      }),
    );
    find.mockResolvedValue({ totalDocs: 1 });
    expect(await readEpisodeBody(args({ id: 2, roles: ['fan'] }, false, find))).toBe(true);
  });
});

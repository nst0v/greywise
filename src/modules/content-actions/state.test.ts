import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getFavoriteIds, hasHeartReaction, isGoing } from './state';

import type { ContentViewer } from '@/modules/access/viewer';

const payload = { find: vi.fn(), count: vi.fn() };
const req = { context: {}, user: { id: 42, roles: ['admin'] } };
const viewer = (authenticated = true) =>
  ({ payload, req, user: authenticated ? req.user : null }) as unknown as ContentViewer;

beforeEach(() => {
  vi.clearAllMocks();
  payload.find.mockResolvedValue({ docs: [{ targetId: 3 }] });
  payload.count.mockResolvedValue({ totalDocs: 1 });
});

describe('saved content mutation state', () => {
  it('does not query private records for guests or an empty gallery', async () => {
    expect(await getFavoriteIds(viewer(false), [1])).toEqual([]);
    expect(await getFavoriteIds(viewer(), [])).toEqual([]);
    expect(await hasHeartReaction(viewer(false), 'news', 1)).toBe(false);
    expect(await isGoing(viewer(false), 1)).toBe(false);
    expect(payload.find).not.toHaveBeenCalled();
    expect(payload.count).not.toHaveBeenCalled();
  });
  it('loads one bounded batch of the current member’s favorites, even for an administrator', async () => {
    expect(await getFavoriteIds(viewer(), [1, 3, 3])).toEqual([3]);
    expect(payload.find).toHaveBeenCalledTimes(1);
    expect(payload.find).toHaveBeenCalledWith({
      collection: 'favorites',
      req,
      user: req.user,
      overrideAccess: false,
      depth: 0,
      page: 1,
      limit: 2,
      select: { targetId: true },
      where: {
        and: [
          { user: { equals: 42 } },
          { targetCollection: { equals: 'galleryItems' } },
          { targetId: { in: [1, 3] } },
        ],
      },
    });
  });
  it('reads only the current member’s heart reaction for the exact document', async () => {
    expect(await hasHeartReaction(viewer(), 'news', 12)).toBe(true);
    expect(payload.count).toHaveBeenCalledWith({
      collection: 'reactions',
      req,
      user: req.user,
      overrideAccess: false,
      where: {
        and: [
          { user: { equals: 42 } },
          { targetCollection: { equals: 'news' } },
          { targetId: { equals: 12 } },
          { type: { equals: 'heart' } },
        ],
      },
    });
    payload.count.mockResolvedValue({ totalDocs: 0 });
    expect(await hasHeartReaction(viewer(), 'posts', 14)).toBe(false);
  });
  it('restores going state while excluding attended records and other users', async () => {
    expect(await isGoing(viewer(), 7)).toBe(true);
    expect(payload.count).toHaveBeenCalledWith({
      collection: 'eventAttendance',
      req,
      user: req.user,
      overrideAccess: false,
      where: {
        and: [{ user: { equals: 42 } }, { event: { equals: 7 } }, { type: { equals: 'going' } }],
      },
    });
    payload.count.mockResolvedValue({ totalDocs: 0 });
    expect(await isGoing(viewer(), 8)).toBe(false);
  });
});

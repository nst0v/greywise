import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ find: vi.fn(), count: vi.fn(), auth: vi.fn() }));
vi.mock('@/lib/payload', () => ({ getPayloadClient: async () => mocks }));
vi.mock('payload', () => ({ createLocalReq: async (options: unknown) => options }));

import { readAuthors } from '@/modules/forum/queries';

import { getPublicProfile } from './profile';

import type { Payload, PayloadRequest } from 'payload';

beforeEach(() => {
  mocks.find.mockReset();
  mocks.count.mockReset();
  mocks.auth.mockReset().mockResolvedValue({ user: null });
});
describe('hidden activity projections', () => {
  it('omits profile awards, uploads and activity values even when their individual switches remain enabled', async () => {
    mocks.find.mockResolvedValue({
      docs: [
        {
          id: 7,
          nickname: 'тиха_дівчина',
          createdAt: '2026-01-01T00:00:00Z',
          xp: 999,
          privacy: { publicProfile: true, hideActivity: true, showUploads: true, showBadges: true },
          pinnedBadges: [3],
        },
      ],
    });
    const profile = await getPublicProfile('тиха_дівчина', 'uk');
    expect(profile).toMatchObject({
      hideActivity: true,
      badges: [],
      uploads: [],
      stats: { posts: 0, reactions: 0, xp: 0, level: 1 },
    });
    expect(mocks.count).not.toHaveBeenCalled();
    expect(mocks.find).toHaveBeenCalledTimes(1);
  });
  it('omits activity-derived awards from visible forum author identities', async () => {
    mocks.find.mockResolvedValue({
      docs: [
        {
          id: 7,
          nickname: 'тиха_дівчина',
          roles: ['fan'],
          privacy: { hideActivity: true, showBadges: true },
          pinnedBadges: [3],
        },
      ],
    });
    const authors = await readAuthors(mocks as unknown as Payload, {} as PayloadRequest, [7]);
    expect(authors.get(7)).toMatchObject({ nickname: 'тиха_дівчина', badges: [] });
    expect(mocks.find).toHaveBeenCalledTimes(1);
  });
});

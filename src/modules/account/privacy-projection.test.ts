import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  find: vi.fn(),
  findByID: vi.fn(),
  count: vi.fn(),
  auth: vi.fn(),
}));
vi.mock('@/lib/payload', () => ({ getPayloadClient: async () => mocks }));
vi.mock('payload', () => ({ createLocalReq: async (options: unknown) => options }));
vi.mock('@/modules/auth/sessions', () => ({ listActiveSessions: async () => [] }));

import { readAuthors } from '@/modules/forum/queries';

import { getAccountSettings, getPublicProfile } from './profile';

import type { Payload, PayloadRequest } from 'payload';

beforeEach(() => {
  mocks.find.mockReset();
  mocks.findByID.mockReset();
  mocks.count.mockReset();
  mocks.auth.mockReset().mockResolvedValue({ user: null });
});
describe('private account details', () => {
  const user = { id: 8, locale: 'uk', nickname: 'тиха_дівчина' };
  const details = {
    birthDate: '2000-02-29',
    instagram: 'test_local',
    telegramHandle: 'test_chat',
    gender: 'female',
  };
  it('only reads the active account and preserves its calendar date verbatim', async () => {
    mocks.auth.mockResolvedValue({ user });
    mocks.find.mockResolvedValue({ docs: [] });
    mocks.findByID.mockResolvedValue({ ...user, ...details });
    const settings = await getAccountSettings(new Headers());
    expect(mocks.findByID).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'users', id: user.id, user, overrideAccess: false }),
    );
    expect(settings.user).toMatchObject(details);
    expect(settings.providers.telegram).toBe(false);
  });
  it('keeps older accounts usable without inventing a day or month of birth', async () => {
    mocks.auth.mockResolvedValue({ user });
    mocks.find.mockResolvedValue({ docs: [] });
    mocks.findByID.mockResolvedValue({
      ...user,
      birthYear: 2000,
      telegramId: '123',
      telegramUsername: 'verified_name',
    });
    const settings = await getAccountSettings(new Headers());
    expect(settings.user).toMatchObject({
      birthDate: '',
      instagram: '',
      telegramHandle: '',
      gender: 'unspecified',
    });
    expect(settings.providers.telegram).toBe(true);
  });
  it('does not request or publish private fields when a fan enables a public profile', async () => {
    mocks.count.mockResolvedValue({ totalDocs: 0 });
    mocks.find.mockResolvedValue({
      docs: [{ ...user, ...details, birthYear: 2000, privacy: { publicProfile: true } }],
    });
    const profile = await getPublicProfile(user.nickname, 'uk');
    expect(profile?.nickname).toBe(user.nickname);
    for (const field of ['birthYear', 'telegramId', 'telegramUsername', ...Object.keys(details)]) {
      expect(mocks.find.mock.calls[0]?.[0].select).not.toHaveProperty(field);
      expect(profile).not.toHaveProperty(field);
    }
  });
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
  it('labels only ready, approved work on an opted-in fan profile', async () => {
    const work = {
      id: 20,
      kind: 'text',
      editorPick: true,
      status: 'approved',
      processingStatus: 'ready',
      rightsConfirmed: true,
    };
    mocks.count.mockResolvedValue({ totalDocs: 0 });
    mocks.find
      .mockResolvedValueOnce({
        docs: [
          {
            id: 8,
            nickname: 'тиха_дівчина',
            createdAt: '2026-01-01T00:00:00Z',
            privacy: { publicProfile: true, showUploads: true },
          },
        ],
      })
      .mockResolvedValueOnce({
        docs: [
          work,
          { ...work, id: 21, deletedAt: '2026-02-02T00:00:00Z' },
          { ...work, id: 22, status: 'rejected' },
          { ...work, id: 23, isAdult: true },
          { ...work, id: 24, rightsConfirmed: false },
          { ...work, id: 25, processingStatus: 'failed' },
        ],
      });
    const profile = await getPublicProfile('тиха_дівчина', 'uk');
    expect(profile?.uploads.filter((item) => item.editorPick).map((item) => item.id)).toEqual([20]);
  });
  it('projects pinned awards in the language of the thread viewer', async () => {
    mocks.find
      .mockResolvedValueOnce({
        docs: [{ id: 7, roles: ['fan'], privacy: { showBadges: true }, pinnedBadges: [3] }],
      })
      .mockResolvedValueOnce({ docs: [{ id: 3, user: 7, badge: 5 }] })
      .mockResolvedValueOnce({
        docs: [{ id: 5, code: 'gucci-scarf', title: 'Шовкова хустка Gucci', rarity: 'rare' }],
      });
    const authors = await readAuthors(mocks as unknown as Payload, {} as PayloadRequest, [7], 'uk');
    expect(authors.get(7)?.badges?.[0]?.title).toBe('Шовкова хустка Gucci');
    expect(mocks.find).toHaveBeenLastCalledWith(
      expect.objectContaining({ collection: 'badges', locale: 'uk' }),
    );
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
    const authors = await readAuthors(mocks as unknown as Payload, {} as PayloadRequest, [7], 'uk');
    expect(authors.get(7)).toMatchObject({ nickname: 'тиха_дівчина', badges: [] });
    expect(mocks.find).toHaveBeenCalledTimes(1);
  });
});

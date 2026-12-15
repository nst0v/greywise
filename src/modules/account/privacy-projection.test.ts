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
  const visibility = {
    showInstagram: true,
    showTelegramHandle: true,
    showBirthDate: true,
    showGender: true,
  };
  const open = { ...user, privacy: { publicProfile: true, hideActivity: true, ...visibility } };
  it('only reads the active account and preserves its calendar date verbatim', async () => {
    mocks.auth.mockResolvedValue({ user });
    mocks.find.mockResolvedValue({ docs: [] });
    mocks.findByID.mockResolvedValue({ ...user, ...details, privacy: visibility });
    const settings = await getAccountSettings(new Headers());
    expect(mocks.findByID).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'users', id: user.id, user, overrideAccess: false }),
    );
    expect(settings.user).toMatchObject(details);
    expect(settings.user.visibility).toEqual(visibility);
    for (const key of Object.keys(visibility))
      expect(settings.user.privacy).not.toHaveProperty(key);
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
      visibility: {
        showInstagram: false,
        showTelegramHandle: false,
        showBirthDate: false,
        showGender: false,
      },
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
    expect(mocks.find).toHaveBeenCalledTimes(1);
    expect(profile).not.toHaveProperty('birthday');
    for (const field of ['birthYear', 'telegramId', 'telegramUsername', ...Object.keys(details)]) {
      expect(mocks.find.mock.calls[0]?.[0].select).not.toHaveProperty(field);
      expect(profile).not.toHaveProperty(field);
    }
  });
  it('shares only selected details and never the login identity or the birth year', async () => {
    mocks.find.mockResolvedValueOnce({ docs: [open] }).mockResolvedValueOnce({
      docs: [
        {
          ...open,
          ...details,
          birthYear: 2000,
          telegramUsername: 'verified_name',
          telegramId: '123',
        },
      ],
    });
    const profile = await getPublicProfile(user.nickname, 'ru');
    expect(profile).toMatchObject({
      instagram: details.instagram,
      telegramHandle: details.telegramHandle,
      birthday: '02-29',
      gender: 'female',
    });
    expect(mocks.find).toHaveBeenCalledTimes(2);
    for (const key of ['birthYear', 'birthDate', 'telegramId', 'telegramUsername', 'privacy']) {
      expect(profile).not.toHaveProperty(key);
    }
    expect(JSON.stringify(profile)).not.toContain('2000');
  });
  it('loads one opted-in field and rechecks consent before sharing it', async () => {
    const privacy = { publicProfile: true, hideActivity: true, showTelegramHandle: true };
    const read = async (consent: boolean) => {
      mocks.find.mockResolvedValueOnce({ docs: [{ ...user, privacy }] }).mockResolvedValueOnce({
        docs: [{ ...user, ...details, privacy: { ...open.privacy, showTelegramHandle: consent } }],
      });
      return getPublicProfile(user.nickname, 'uk');
    };
    const profile = await read(true);
    expect(mocks.find.mock.calls[1]?.[0].select).toEqual({ privacy: true, telegramHandle: true });
    expect(profile?.telegramHandle).toBe(details.telegramHandle);
    for (const key of ['instagram', 'birthday', 'gender']) expect(profile).not.toHaveProperty(key);
    const revoked = await read(false);
    expect(revoked?.nickname).toBe(user.nickname);
    expect(revoked).not.toHaveProperty('telegramHandle');
  });
  it('keeps malformed legacy data and unspecified gender private', async () => {
    mocks.find.mockResolvedValueOnce({ docs: [open] }).mockResolvedValueOnce({
      docs: [
        {
          ...open,
          instagram: 'bad..handle',
          telegramHandle: 'https://t.me/quiet_chat',
          telegramUsername: 'verified_name',
          gender: 'unspecified',
          birthDate: '2001-02-29',
        },
      ],
    });
    const profile = await getPublicProfile(user.nickname, 'uk');
    expect(profile?.nickname).toBe(user.nickname);
    for (const key of ['instagram', 'telegramHandle', 'birthday', 'gender'])
      expect(profile).not.toHaveProperty(key);
  });
  it('stops before reading details of a private or blocked profile', async () => {
    mocks.find.mockResolvedValueOnce({
      docs: [{ ...open, privacy: { ...open.privacy, publicProfile: false } }],
    });
    expect(await getPublicProfile(user.nickname, 'uk')).toBeNull();
    mocks.auth.mockResolvedValueOnce({ user: { id: 1, blockedUsers: [user.id] } });
    mocks.find.mockResolvedValueOnce({ docs: [open] });
    expect(await getPublicProfile(user.nickname, 'uk')).toBeNull();
    expect(mocks.find).toHaveBeenCalledTimes(2);
  });
  it('stops if the profile was closed between the two reads', async () => {
    mocks.find.mockResolvedValueOnce({ docs: [open] }).mockResolvedValueOnce({ docs: [] });
    expect(await getPublicProfile(user.nickname, 'uk')).toBeNull();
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

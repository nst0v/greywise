import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  find: vi.fn(),
  byId: vi.fn(),
  count: vi.fn(),
  auth: vi.fn(),
  requireUser: vi.fn(),
  actor: null as unknown,
  profile: {} as Record<string, unknown>,
  uploads: [] as Record<string, unknown>[],
  awards: [] as Record<string, unknown>[],
  preferences: [] as Record<string, unknown>[],
}));
vi.mock('@/lib/payload', () => ({
  getPayloadClient: () => ({
    find: mocks.find,
    findByID: mocks.byId,
    count: mocks.count,
    auth: mocks.auth,
  }),
}));
vi.mock('payload', () => ({ createLocalReq: async (options: unknown) => options }));
vi.mock('@/modules/auth/guards', () => ({ requireUser: mocks.requireUser }));
vi.mock('@/modules/auth/sessions', () => ({
  listActiveSessions: async () => [{ id: 'own-session' }],
}));

import { env } from '@/lib/env';
import { checkNickname, getAccountSettings, getPublicProfile } from '@/modules/account/profile';
import { AuthError } from '@/modules/auth/errors';
import { validFanMediaUrl } from '@/modules/fan-uploads/token';

beforeEach(() => {
  vi.resetAllMocks();
  mocks.actor = null;
  mocks.uploads = [];
  mocks.awards = [];
  mocks.preferences = [];
  mocks.profile = {
    id: 7,
    nickname: 'quiet_fan',
    email: 'private@example.invalid',
    roles: ['fan'],
    telegramId: 'private-provider',
    sessionVersion: 3,
    createdAt: '2020-01-01T00:00:00Z',
    locale: 'ru',
    timezone: 'UTC',
    privacy: { publicProfile: true },
    _verified: true,
    emailLoginEnabled: true,
  };
  mocks.auth.mockImplementation(() => ({ user: mocks.actor }));
  mocks.requireUser.mockImplementation(() => {
    if (!mocks.actor) throw new AuthError('credentials', 401);
    return { payload: { find: mocks.find, findByID: mocks.byId }, user: mocks.actor, req: {} };
  });
  mocks.byId.mockImplementation(() => mocks.profile);
  mocks.find.mockImplementation(({ collection }: { collection: string }) => ({
    docs:
      collection === 'users'
        ? [mocks.profile]
        : collection === 'fanUploads'
          ? mocks.uploads
          : collection === 'userBadges'
            ? mocks.awards
            : mocks.preferences,
    totalDocs: 1,
    page: 2,
    totalPages: 3,
  }));
  mocks.count.mockResolvedValue({ totalDocs: 2 });
});
describe('account projection privacy and image boundaries', () => {
  it('rejects invalid nicknames before a directory read and filters occupied suggestions', async () => {
    expect(await checkNickname('admin')).toMatchObject({ available: false });
    expect(mocks.find).not.toHaveBeenCalled();
    mocks.find.mockResolvedValueOnce({
      docs: [{ nickname: 'quiet_fan' }, { nickname: 'quiet_fan_1' }],
    });
    expect(await checkNickname('quiet_fan')).toEqual({
      available: false,
      suggestions: ['quiet_fan_2', 'quiet_fan_3'],
    });
    mocks.actor = { id: 7 };
    mocks.find.mockResolvedValueOnce({ docs: [] });
    expect((await checkNickname('quiet_fan')).available).toBe(true);
    expect(mocks.find).toHaveBeenLastCalledWith(
      expect.objectContaining({
        limit: 4,
        select: { nickname: true },
        where: {
          and: [
            { nickname: { in: ['quiet_fan', 'quiet_fan_1', 'quiet_fan_2', 'quiet_fan_3'] } },
            { id: { not_equals: 7 } },
          ],
        },
      }),
    );
  });
  it('does not expose accounts excluded by the directory or blocked by the viewer', async () => {
    expect(await getPublicProfile('admin', 'ru')).toBeNull();
    mocks.find.mockResolvedValueOnce({ docs: [] });
    expect(await getPublicProfile('quiet_fan', 'ru')).toBeNull();
    mocks.actor = { id: 9, blockedUsers: [7] };
    expect(await getPublicProfile('quiet_fan', 'ru')).toBeNull();
    expect(mocks.count).not.toHaveBeenCalled();
  });
  it('uses an explicit public whitelist and keeps private identity data out of its result', async () => {
    const result = await getPublicProfile('quiet_fan', 'uk');
    expect(result).toMatchObject({
      id: 7,
      city: null,
      bio: '',
      memberNumber: null,
      badges: [],
      uploads: [],
      stats: { posts: 2, reactions: 2, xp: 0, level: 1 },
    });
    expect(JSON.stringify(result)).not.toContain('private');
    expect(mocks.find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'users',
        select: expect.not.objectContaining({
          email: true,
          telegramId: true,
          sessionVersion: true,
        }),
        where: {
          and: expect.arrayContaining([
            { 'privacy.publicProfile': { equals: true } },
            { deletedAt: { exists: false } },
            { anonymizedAt: { exists: false } },
            { bannedAt: { exists: false } },
          ]),
        },
      }),
    );
  });
  it.each([undefined, 12, { url: 'https://outside.invalid/avatar.png' }, { url: 'http://[' }])(
    'does not publish an invalid or external avatar %j',
    async (avatar) => {
      mocks.profile.avatar = avatar;
      expect((await getPublicProfile('quiet_fan', 'ru'))?.avatarUrl).toBeNull();
    },
  );
  it('prefers the local avatar derivative and keeps query parameters inside the canonical origin', async () => {
    mocks.profile.avatar = {
      url: '/api/media/file/original.webp',
      sizes: {
        avatar128: { url: `${env.NEXT_PUBLIC_SITE_URL}/api/media/file/small.webp?size=128` },
      },
    };
    expect((await getPublicProfile('quiet_fan', 'ru'))?.avatarUrl).toBe(
      '/api/media/file/small.webp?size=128',
    );
    mocks.profile.avatar = { url: '/api/media/file/original.webp' };
    expect((await getPublicProfile('quiet_fan', 'ru'))?.avatarUrl).toBe(
      '/api/media/file/original.webp',
    );
  });
  it('shows only pinned populated awards and signs ready media without exposing private originals', async () => {
    mocks.profile.privacy = {
      publicProfile: true,
      showCity: true,
      showBadges: true,
      showUploads: true,
    };
    mocks.profile.city = 'kyiv';
    mocks.profile.pinnedBadges = [21, { id: 22 }, 23];
    mocks.awards = [
      { id: 21, badge: { title: 'Песня', code: 'song', rarity: 'rare' } },
      { id: 22, badge: 5 },
    ];
    mocks.uploads = [
      { id: 31, kind: 'image', processingStatus: 'ready' },
      { id: 32, kind: 'video', processingStatus: 'ready', caption: 'Вечер' },
      {
        id: 33,
        kind: 'video',
        processingStatus: 'ready',
        externalUrl: 'https://example.invalid/video',
        poster: { url: '/api/media/file/poster.webp' },
      },
      {
        id: 34,
        kind: 'text',
        processingStatus: 'ready',
        media: { url: '/api/media/file/text.webp' },
      },
      {
        id: 35,
        kind: 'image',
        processingStatus: 'pending',
        poster: { url: 'https://outside.invalid/private' },
        media: { url: '/api/media/file/fallback.webp' },
      },
    ];
    const result = await getPublicProfile('quiet_fan', 'uk', 2);
    expect(result?.city).toBe('kyiv');
    expect(result?.badges).toEqual([{ id: 21, title: 'Песня', code: 'song', rarity: 'rare' }]);
    expect(result).toMatchObject({ page: 2, totalPages: 3 });
    for (const [index, variant] of ['800', 'poster'].entries()) {
      const raw = result?.uploads[index]?.url;
      if (!raw) throw new Error('Missing ready media URL');
      const url = new URL(raw, env.NEXT_PUBLIC_SITE_URL);
      expect(validFanMediaUrl(31 + index, variant, url)).toBe(true);
    }
    expect(result?.uploads.slice(2).map((upload) => upload.url)).toEqual([
      '/api/media/file/poster.webp',
      '/api/media/file/text.webp',
      '/api/media/file/fallback.webp',
    ]);
    expect(mocks.find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'fanUploads',
        overrideAccess: false,
        limit: 12,
        page: 2,
      }),
    );
  });
  it('uses private defaults when older settings have no privacy object or saved currency', async () => {
    mocks.actor = { id: 7 };
    mocks.profile.privacy = undefined;
    const result = await getAccountSettings(new Headers(), 'uk');
    expect(mocks.find).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'userBadges', locale: 'uk', overrideAccess: false }),
    );
    expect(result.user.currency).toBe('RUB');
    expect(result.user.privacy).toEqual({
      publicProfile: false,
      hideActivity: false,
      showBadges: false,
      showUploads: false,
      showCity: false,
    });
    expect(result.user.notificationPreferences).toEqual({ email: false, telegram: false });
  });
  it('requires authentication for settings and omits passwords, provider IDs and raw user records', async () => {
    await expect(getAccountSettings(new Headers())).rejects.toMatchObject({ status: 401 });
    mocks.actor = { id: 7 };
    mocks.profile.locale = 'uk';
    mocks.profile.pinnedBadges = [21, { id: 22 }, null];
    mocks.awards = [
      { id: 21, badge: { title: 'Пісня', code: 'song' } },
      { id: 22, badge: 5 },
    ];
    mocks.preferences = [
      { channel: 'email', enabled: true },
      { channel: 'telegram', enabled: true },
    ];
    const result = await getAccountSettings(new Headers());
    expect(result.user).toMatchObject({
      currency: 'UAH',
      pinnedBadges: [21, 22],
      bio: '',
      city: '',
      interests: [],
      notificationPreferences: { email: true, telegram: true },
      privacy: { showCity: false },
    });
    expect(result.badges).toEqual([
      { id: 21, title: 'Пісня', code: 'song' },
      { id: 22, title: '', code: null },
    ]);
    expect(result.sessions).toEqual([{ id: 'own-session' }]);
    expect(JSON.stringify(result.user)).not.toContain('private');
    expect(mocks.byId).toHaveBeenCalledWith(
      expect.objectContaining({ id: 7, overrideAccess: false }),
    );
    mocks.profile.locale = 'ru';
    mocks.profile.currency = 'EUR';
    mocks.profile.bio = 'Песня';
    mocks.profile.city = 'kyiv';
    mocks.profile.privacy = {
      publicProfile: true,
      showBadges: true,
      showUploads: true,
      showCity: true,
      hideActivity: true,
    };
    expect((await getAccountSettings(new Headers())).user).toMatchObject({
      currency: 'EUR',
      bio: 'Песня',
      city: 'kyiv',
      privacy: { hideActivity: true },
    });
  });
});

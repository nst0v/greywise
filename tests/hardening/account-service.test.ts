import sharp from 'sharp';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  actor: {} as Record<string, unknown>,
  authenticated: true,
  begin: vi.fn(),
  commit: vi.fn(),
  rollback: vi.fn(),
  execute: vi.fn(),
  byId: vi.fn(),
  find: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  updateOne: vi.fn(),
  queue: vi.fn(),
  audit: vi.fn(),
  unsafe: false,
  taken: false,
  ownedBadges: 1,
  linked: false,
  preferences: [] as Record<string, unknown>[],
  legal: [] as Record<string, unknown>[],
  sessions: {} as Record<string, { db: { execute: unknown } }>,
}));
vi.mock('payload', () => ({
  createLocalReq: async (options: { user?: unknown; req?: Record<string, unknown> }) => ({
    ...options.req,
    user: options.user,
  }),
}));
vi.mock('@/lib/payload', () => ({ getPayloadClient: () => fixturePayload() }));
vi.mock('@/modules/auth/guards', async () => ({
  requireUser: async () => {
    if (!mocks.authenticated)
      throw new (await import('@/modules/auth/errors')).AuthError('credentials', 401);
    return { payload: fixturePayload(), user: mocks.actor, req: {} };
  },
}));
vi.mock('@/modules/auth/audit', () => ({ auditAuth: mocks.audit }));
vi.mock('@/modules/account/profile-safety', () => ({ unsafeProfileText: () => mocks.unsafe }));

import {
  disconnectProvider,
  finishOnboarding,
  getConsentVersions,
  requestDeletion,
  requestExport,
  saveAvatar,
  updateProfile,
} from '@/modules/account/service';

import type { Payload } from 'payload';

function fixturePayload() {
  return {
    find: mocks.find,
    findByID: mocks.byId,
    create: mocks.create,
    update: mocks.update,
    delete: mocks.remove,
    jobs: { queue: mocks.queue },
    db: {
      beginTransaction: mocks.begin,
      commitTransaction: mocks.commit,
      rollbackTransaction: mocks.rollback,
      sessions: mocks.sessions,
      updateOne: mocks.updateOne,
    },
  };
}
const headers = new Headers();
const onboard = {
  locale: 'uk',
  currency: 'EUR',
  interests: ['music'],
  consentPd: true,
  consentRules: true,
  consentPdVersion: 'pd-1',
  consentRulesVersion: 'rules-1',
  ageConfirmed: true,
};
const prefInput = { notificationPreferences: { email: false, telegram: true } };
async function avatarFile() {
  const bytes = await sharp({
    create: { width: 20, height: 10, channels: 3, background: { r: 77, g: 77, b: 36 } },
  })
    .png()
    .toBuffer();
  return new File([new Uint8Array(bytes)], 'avatar.png', { type: 'image/png' });
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.authenticated = true;
  mocks.unsafe = false;
  mocks.taken = false;
  mocks.linked = false;
  mocks.ownedBadges = 1;
  mocks.preferences = [];
  mocks.actor = {
    id: 7,
    roles: ['fan'],
    nickname: 'quiet_fan',
    locale: 'ru',
    interests: [],
    emailLoginEnabled: true,
    _verified: true,
    telegramId: null,
    vkId: null,
    onboardingCompletedAt: '2026-01-01',
    adultConfirmedAt: null,
  };
  mocks.legal = [
    { key: 'personal-data-consent', documentVersion: 'pd-1' },
    { key: 'community-rules', documentVersion: 'rules-1' },
  ];
  mocks.sessions = { '1': { db: { execute: mocks.execute } } };
  mocks.begin.mockResolvedValue('1');
  mocks.byId.mockImplementation(() => mocks.actor);
  mocks.find.mockImplementation(({ collection }: { collection: string }) => ({
    docs:
      collection === 'pages'
        ? mocks.legal
        : collection === 'notificationPrefs'
          ? mocks.preferences
          : [],
    totalDocs:
      collection === 'users'
        ? Number(mocks.taken)
        : collection === 'telegramLinks'
          ? Number(mocks.linked)
          : collection === 'userBadges'
            ? mocks.ownedBadges
            : 0,
  }));
  mocks.create.mockResolvedValue({ id: 30, url: '/api/media/file/avatar.webp' });
  mocks.update.mockResolvedValue({});
  mocks.queue.mockResolvedValue({ id: 90 });
});
describe('account service mutation and lifecycle boundaries', () => {
  it('rejects unknown writable fields and missing session before any transaction', async () => {
    await expect(updateProfile(headers, { roles: ['admin'] })).rejects.toMatchObject({
      code: 'invalid_input',
    });
    await expect(disconnectProvider(headers, { provider: 'untrusted' })).rejects.toMatchObject({
      code: 'invalid_input',
    });
    await expect(finishOnboarding(headers, {})).rejects.toMatchObject({ code: 'consent_required' });
    expect(mocks.begin).not.toHaveBeenCalled();
    mocks.authenticated = false;
    await expect(updateProfile(headers, { telegramHandle: '@quiet_fan' })).rejects.toMatchObject({
      status: 401,
    });
    expect(mocks.begin).not.toHaveBeenCalled();
  });
  it.each([
    [{ telegramHandle: '@Quiet_Fan' }, { telegramHandle: 'quiet_fan' }],
    [{ instagram: '@Quiet.Fan' }, { instagram: 'quiet.fan' }],
    [{ telegramHandle: ' ' }, { telegramHandle: null }],
    [{ instagram: '' }, { instagram: null }],
  ])(
    'updates only the supplied handle without touching login or preferences %#',
    async (input, data) => {
      mocks.actor.telegramId = '123';
      mocks.actor.telegramUsername = 'verified_name';
      expect(await updateProfile(headers, input)).toEqual({ ok: true });
      expect(mocks.update).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          collection: 'users',
          id: mocks.actor.id,
          overrideAccess: false,
          data,
        }),
      );
      expect(mocks.create).not.toHaveBeenCalled();
      expect(mocks.audit).toHaveBeenCalledWith(
        expect.anything(),
        mocks.actor.id,
        'profile.updated',
        {},
        expect.anything(),
      );
    },
  );
  it.each([
    [{ telegramHandle: 't.me/quiet_fan' }, 'invalidTelegramHandle'],
    [{ instagram: 'instagram.com/quiet_fan' }, 'invalidInstagram'],
    [{ telegramId: '123' }, 'invalid_input'],
    [{ telegramUsername: 'quiet_fan' }, 'invalid_input'],
    [{ id: 8, telegramHandle: 'quiet_fan' }, 'invalid_input'],
  ] as const)('rejects invalid handles and protected identity fields %#', async (input, code) => {
    await expect(updateProfile(headers, input)).rejects.toMatchObject({ code, status: 400 });
    expect(mocks.begin).not.toHaveBeenCalled();
  });
  it('fails closed without a transaction/session and rolls back a failed identity refresh', async () => {
    mocks.begin.mockResolvedValueOnce(null);
    await expect(updateProfile(headers, {})).rejects.toMatchObject({ status: 503 });
    mocks.sessions = {};
    await expect(updateProfile(headers, {})).rejects.toMatchObject({ status: 503 });
    expect(mocks.rollback).toHaveBeenCalledWith('1');
    mocks.sessions = { '1': { db: { execute: mocks.execute } } };
    mocks.byId.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(updateProfile(headers, {})).rejects.toThrow('database unavailable');
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.commit).not.toHaveBeenCalled();
  });
  it('rejects a conflicting nickname and unsafe profile text without saving changes', async () => {
    mocks.taken = true;
    await expect(updateProfile(headers, { nickname: 'another_fan' })).rejects.toMatchObject({
      code: 'nickname_taken',
      status: 409,
    });
    expect(mocks.update).not.toHaveBeenCalled();
    mocks.taken = false;
    mocks.unsafe = true;
    await expect(updateProfile(headers, { bio: 'Private contact' })).rejects.toMatchObject({
      code: 'unsafe_profile',
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('accepts a free normalized nickname and prevents pinning awards from another account', async () => {
    expect(await updateProfile(headers, { nickname: 'Another_Fan', pinnedBadges: [21] })).toEqual({
      ok: true,
    });
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'users',
        id: 7,
        overrideAccess: false,
        data: { nickname: 'another_fan', pinnedBadges: [21] },
      }),
    );
    mocks.update.mockClear();
    mocks.ownedBadges = 0;
    await expect(updateProfile(headers, { pinnedBadges: [21] })).rejects.toMatchObject({
      code: 'invalid_input',
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('clears pinned awards explicitly and changes adult confirmation only after onboarding', async () => {
    await updateProfile(headers, { pinnedBadges: [], adultConfirmed: true });
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { pinnedBadges: [] } }),
    );
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        overrideAccess: true,
        data: { adultConfirmedAt: expect.any(String) },
      }),
    );
    expect(mocks.audit).toHaveBeenCalledWith(
      expect.anything(),
      7,
      'adult.confirmed',
      expect.anything(),
      expect.anything(),
    );
    mocks.actor.adultConfirmedAt = '2026-01-01';
    await updateProfile(headers, { adultConfirmed: false });
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { adultConfirmedAt: null } }),
    );
    mocks.actor.onboardingCompletedAt = null;
    mocks.actor.adultConfirmedAt = null;
    await expect(updateProfile(headers, { adultConfirmed: true })).rejects.toMatchObject({
      code: 'consent_required',
    });
    expect(mocks.rollback).toHaveBeenCalledWith('1');
  });
  it('updates existing preference cells, creates missing cells, and never enables unlinked Telegram delivery', async () => {
    mocks.preferences = [{ id: 11, type: 'order', channel: 'email' }];
    await updateProfile(headers, prefInput);
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'notificationPrefs',
        id: 11,
        data: { enabled: false },
      }),
    );
    const telegram = mocks.create.mock.calls
      .map((call) => call[0] as { collection: string; data: { channel: string; enabled: boolean } })
      .filter(
        (entry) => entry.collection === 'notificationPrefs' && entry.data.channel === 'telegram',
      );
    expect(telegram.length).toBeGreaterThan(0);
    expect(telegram.every((entry) => !entry.data.enabled)).toBe(true);
    mocks.linked = true;
    mocks.actor.interests = ['music'];
    mocks.create.mockClear();
    await updateProfile(headers, prefInput);
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'notificationPrefs',
        data: expect.objectContaining({
          user: 7,
          channel: 'telegram',
          type: 'release',
          enabled: true,
        }),
      }),
    );
  });
  it('requires both current consent versions and preserves completed onboarding', async () => {
    expect(await finishOnboarding(headers, onboard)).toEqual({ ok: true, next: '/ru' });
    expect(mocks.update).not.toHaveBeenCalled();
    mocks.actor.onboardingCompletedAt = null;
    await expect(
      finishOnboarding(headers, { ...onboard, consentRulesVersion: 'old' }),
    ).rejects.toMatchObject({ code: 'consent_required' });
    expect(mocks.update).not.toHaveBeenCalled();
    expect(await finishOnboarding(headers, { ...onboard, adultConfirmed: true })).toEqual({
      ok: true,
      next: '/uk',
    });
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'users',
        id: 7,
        data: expect.objectContaining({
          locale: 'uk',
          consentRulesVersion: 'rules-1',
          adultConfirmedAt: expect.any(String),
        }),
      }),
    );
    mocks.legal = [];
    await expect(
      getConsentVersions(fixturePayload() as unknown as Payload, 'uk'),
    ).rejects.toMatchObject({ status: 503 });
    mocks.legal = [{ key: 'personal-data-consent', documentVersion: 'pd-1' }];
    await expect(
      getConsentVersions(fixturePayload() as unknown as Payload, 'ru'),
    ).rejects.toMatchObject({ status: 503 });
  });
  it.each(['email', 'telegram', 'vk'] as const)(
    'disconnects %s only while another verified login remains',
    async (provider) => {
      mocks.actor.telegramId = '123';
      mocks.actor.vkId = '456';
      expect(await disconnectProvider(headers, { provider })).toEqual({ ok: true });
      const expected =
        provider === 'email'
          ? { emailLoginEnabled: false }
          : provider === 'telegram'
            ? { telegramId: null, telegramUsername: null }
            : { vkId: null };
      expect(mocks.update).toHaveBeenCalledWith(
        expect.objectContaining({ collection: 'users', id: 7, data: expected }),
      );
      if (provider === 'email') expect(mocks.remove).not.toHaveBeenCalled();
      else
        expect(mocks.remove).toHaveBeenCalledWith(
          expect.objectContaining({
            collection: 'socialAccounts',
            where: { and: [{ user: { equals: 7 } }, { provider: { equals: provider } }] },
          }),
        );
    },
  );
  it('cannot remove the final login method and queues exports only for a verified email owner', async () => {
    await expect(disconnectProvider(headers, { provider: 'email' })).rejects.toMatchObject({
      code: 'last_login_method',
    });
    expect(mocks.update).not.toHaveBeenCalled();
    mocks.actor.emailLoginEnabled = false;
    await expect(requestExport(headers)).rejects.toMatchObject({ code: 'verified_email_required' });
    mocks.actor.emailLoginEnabled = true;
    mocks.actor._verified = false;
    await expect(requestExport(headers)).rejects.toMatchObject({ code: 'verified_email_required' });
    expect(mocks.queue).not.toHaveBeenCalled();
    mocks.actor._verified = true;
    expect(await requestExport(headers)).toEqual({ ok: true, jobId: 90 });
    expect(mocks.queue).toHaveBeenCalledWith(
      expect.objectContaining({ task: 'account-export', input: { userId: 7 } }),
    );
  });
  it('marks deletion and removes sessions in the same authenticated transaction', async () => {
    expect(await requestDeletion(headers)).toEqual({ ok: true });
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'users',
        id: 7,
        data: { deletedAt: expect.any(String) },
      }),
    );
    expect(mocks.updateOne).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'users',
        id: 7,
        data: { sessions: [] },
        returning: false,
      }),
    );
    expect(mocks.commit).toHaveBeenCalledWith('1');
  });
  it('rejects oversized, mismatched and out-of-bounds avatar input before any media write', async () => {
    await expect(
      saveAvatar(
        headers,
        new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' }),
        {},
      ),
    ).rejects.toMatchObject({ code: 'invalid_avatar' });
    await expect(
      saveAvatar(headers, new File(['<svg/>'], 'fake.png', { type: 'image/png' }), {}),
    ).rejects.toMatchObject({ code: 'invalid_avatar' });
    await expect(
      saveAvatar(headers, await avatarFile(), { cropX: 500, cropY: 0, cropSize: 10 }),
    ).rejects.toMatchObject({ code: 'invalid_avatar' });
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it.each(['ru', 'uk'])(
    'stores sanitized avatar bytes with bilingual metadata from a %s account',
    async (locale) => {
      mocks.actor.locale = locale;
      expect(await saveAvatar(headers, await avatarFile(), {})).toEqual({
        ok: true,
        avatarUrl: '/api/media/file/avatar.webp',
      });
      const created = mocks.create.mock.calls[0]?.[0] as {
        file: { data: Buffer; mimetype: string };
        data: unknown;
      };
      expect(created.file.mimetype).toBe('image/webp');
      expect(created.file.data.subarray(8, 12).toString()).toBe('WEBP');
      expect(created.data).toEqual({ alt: 'quiet_fan', uploadedBy: 7 });
      expect(mocks.update).toHaveBeenCalledWith(
        expect.objectContaining({ collection: 'media', locale: locale === 'ru' ? 'uk' : 'ru' }),
      );
      expect(mocks.update).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'users',
          overrideAccess: false,
          data: { avatar: 30 },
        }),
      );
    },
  );
  it('removes an uploaded avatar if localized metadata or the final profile update fails', async () => {
    for (const failedCall of [1, 2]) {
      mocks.update.mockReset();
      if (failedCall === 2) mocks.update.mockResolvedValueOnce({});
      mocks.update.mockRejectedValueOnce(new Error('persistence failed'));
      await expect(saveAvatar(headers, await avatarFile(), {})).rejects.toThrow(
        'persistence failed',
      );
      expect(mocks.remove).toHaveBeenLastCalledWith(
        expect.objectContaining({ collection: 'media', id: 30, overrideAccess: true }),
      );
    }
  });
});

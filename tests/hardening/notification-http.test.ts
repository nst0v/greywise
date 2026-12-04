import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const mocks = vi.hoisted(() => ({
  enabled: true,
  actor: null as null | { id: number; roles: string[] },
  requireUser: vi.fn(),
  rate: vi.fn(),
  count: vi.fn(),
  inbox: vi.fn(),
  read: vi.fn(),
  preferences: vi.fn(),
  save: vi.fn(),
  telegram: vi.fn(),
  schedule: vi.fn(),
}));
vi.mock('@/config/features', () => ({ isEnabled: () => mocks.enabled }));
vi.mock('@/lib/payload', () => ({ getPayloadClient: () => ({ count: mocks.count }) }));
vi.mock('@/lib/rate-limit', () => ({ checkWriteRateLimit: mocks.rate }));
vi.mock('@/modules/auth/guards', async (original) => {
  const actual = await original<typeof import('@/modules/auth/guards')>();
  return {
    ...actual,
    requireUser: mocks.requireUser,
    requireRole: async (headers: Headers, roles: Parameters<typeof actual.authorizeRole>[1]) => {
      const context = (await mocks.requireUser(headers)) as {
        user: { id: number; roles: string[] };
      };
      actual.authorizeRole(context.user, roles);
      return context;
    },
  };
});
vi.mock('@/modules/notifications/inbox', () => ({
  getNotificationInbox: mocks.inbox,
  markNotificationsRead: mocks.read,
}));
vi.mock('@/modules/notifications/preferences', () => ({
  getNotificationPreferences: mocks.preferences,
  saveNotificationPreferences: mocks.save,
}));
vi.mock('@/modules/notifications/telegram', () => ({
  createTelegramNotificationLink: mocks.telegram,
}));
vi.mock('@/modules/notifications/announcements', async (original) => ({
  ...(await original<typeof import('@/modules/notifications/announcements')>()),
  scheduleAnnouncement: mocks.schedule,
}));

import { env } from '@/lib/env';
import { AuthError } from '@/modules/auth/errors';
import { notificationGet, notificationPost } from '@/modules/notifications/inbox-http';

const origin = new URL(env.NEXT_PUBLIC_SITE_URL).origin;
const post = (body: unknown = {}, extra: Record<string, string> = {}) =>
  new Request(`${origin}/api/notifications/read`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json', ...extra },
    body: JSON.stringify(body),
  });
const get = (query = '') => new Request(`${origin}/api/notifications/inbox${query}`);
const announcement = {
  ru: { title: 'Письмо', body: 'Сегодня делюсь новой песней.' },
  uk: { title: 'Лист', body: 'Сьогодні ділюся новою піснею.' },
  startsAt: '2040-01-02T12:00:00.000Z',
  audience: 'all',
  channels: ['inApp'],
};
async function result(response: Response, status: number, body: unknown) {
  expect(response.status).toBe(status);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(await response.json()).toEqual(body);
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.enabled = true;
  mocks.actor = { id: 7, roles: ['fan'] };
  mocks.rate.mockResolvedValue({ allowed: true });
  mocks.requireUser.mockImplementation(() => {
    if (!mocks.actor) throw new AuthError('credentials', 401);
    return { payload: { count: mocks.count }, user: mocks.actor, req: { user: mocks.actor } };
  });
  mocks.count.mockResolvedValue({ totalDocs: 3 });
  mocks.inbox.mockResolvedValue({ items: [], unread: 3, nextCursor: null });
  mocks.preferences.mockResolvedValue({ preferences: [] });
  mocks.read.mockResolvedValue({ ok: true });
  mocks.save.mockResolvedValue({ ok: true });
  mocks.telegram.mockResolvedValue({ url: 'https://t.me/synthetic_bot?start=fixture' });
  mocks.schedule.mockResolvedValue({ ok: true, id: 11 });
});

describe('notification HTTP authorization, visibility and input boundaries', () => {
  it('hides both read and write endpoints when the account feature is disabled', async () => {
    mocks.enabled = false;
    await result(await notificationGet(get(), 'unread'), 404, { ok: false, error: 'missing' });
    await result(await notificationPost(post(), 'read'), 404, { ok: false, error: 'missing' });
    expect(mocks.requireUser).not.toHaveBeenCalled();
    expect(mocks.read).not.toHaveBeenCalled();
  });
  it.each(['inbox', 'preferences', 'unread', 'missing'])(
    'requires a current session before %s reads',
    async (action) => {
      mocks.actor = null;
      await result(await notificationGet(get(), action), 401, { ok: false, error: 'credentials' });
      expect(mocks.count).not.toHaveBeenCalled();
      expect(mocks.inbox).not.toHaveBeenCalled();
    },
  );
  it('scopes unread counts to the actor and omits hidden inbox items', async () => {
    await result(await notificationGet(get(), 'unread'), 200, { ok: true, unread: 3 });
    expect(mocks.count).toHaveBeenCalledWith({
      collection: 'notifications',
      req: { user: mocks.actor },
      overrideAccess: false,
      where: {
        user: { equals: 7 },
        readAt: { exists: false },
        inAppVisible: { not_equals: false },
      },
    });
  });
  it.each(['', '?cursor=123'])('preserves authenticated inbox pagination %s', async (query) => {
    await result(await notificationGet(get(query), 'inbox'), 200, {
      items: [],
      unread: 3,
      nextCursor: null,
    });
    expect(mocks.inbox).toHaveBeenCalledWith(
      expect.anything(),
      mocks.actor,
      query ? '123' : undefined,
    );
  });
  it('returns private preferences and a missing response for unknown reads', async () => {
    await result(await notificationGet(get(), 'preferences'), 200, { ok: true, preferences: [] });
    await result(await notificationGet(get(), 'missing'), 404, { ok: false, error: 'missing' });
  });
  it('translates validation failures but suppresses provider and database messages', async () => {
    const invalid = z.number().safeParse('bad');
    if (invalid.success) throw new Error('Expected an invalid number');
    mocks.inbox
      .mockRejectedValueOnce(invalid.error)
      .mockRejectedValueOnce(new Error('private database key'));
    await result(await notificationGet(get(), 'inbox'), 400, { ok: false, error: 'validation' });
    await result(await notificationGet(get(), 'inbox'), 503, { ok: false, error: 'unavailable' });
  });
  it.each([undefined, 'https://foreign.invalid'])(
    'rejects %s Origin before side effects',
    async (value) => {
      const request = new Request(`${origin}/api/notifications/read`, {
        method: 'POST',
        headers: value ? { origin: value } : {},
        body: '{}',
      });
      await result(await notificationPost(request, 'read'), 403, { ok: false, error: 'forbidden' });
      expect(mocks.requireUser).not.toHaveBeenCalled();
      expect(mocks.read).not.toHaveBeenCalled();
    },
  );
  it('fails closed when the write budget or Redis is unavailable', async () => {
    mocks.rate.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 30 });
    const limited = await notificationPost(post(), 'read');
    expect(limited.headers.get('retry-after')).toBe('30');
    await result(limited, 429, { ok: false, error: 'rateLimit' });
    mocks.rate.mockRejectedValueOnce(new Error('redis token'));
    await result(await notificationPost(post(), 'read'), 503, { ok: false, error: 'unavailable' });
    expect(mocks.read).not.toHaveBeenCalled();
  });
  it('rejects malformed or oversized JSON before authorization or persistence', async () => {
    const malformed = new Request(`${origin}/api/notifications/read`, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: '{',
    });
    await result(await notificationPost(malformed, 'read'), 400, {
      ok: false,
      error: 'validation',
    });
    expect((await notificationPost(post('x'.repeat(16385)), 'read')).status).toBe(413);
    expect((await notificationPost(post('x'.repeat(32769)), 'announcement-preview')).status).toBe(
      413,
    );
    expect(mocks.requireUser).not.toHaveBeenCalled();
    expect(mocks.schedule).not.toHaveBeenCalled();
  });
  it.each(['read', 'preferences', 'telegram-link', 'missing'])(
    'requires authentication before %s writes',
    async (action) => {
      mocks.actor = null;
      await result(await notificationPost(post(), action), 401, {
        ok: false,
        error: 'credentials',
      });
      expect(mocks.read).not.toHaveBeenCalled();
      expect(mocks.save).not.toHaveBeenCalled();
      expect(mocks.telegram).not.toHaveBeenCalled();
    },
  );
  it.each(['read', 'telegram-link'])(
    'rejects mass-assigned recipient fields for %s',
    async (action) => {
      await result(await notificationPost(post({ userId: 99 }), action), 400, {
        ok: false,
        error: 'validation',
      });
      expect(mocks.read).not.toHaveBeenCalled();
      expect(mocks.telegram).not.toHaveBeenCalled();
    },
  );
  it('acknowledges the current inbox, saves preferences and creates an explicit Telegram link', async () => {
    await result(await notificationPost(post(), 'read'), 200, { ok: true });
    await result(await notificationPost(post({ timezone: 'UTC' }), 'preferences'), 200, {
      ok: true,
    });
    await result(await notificationPost(post(), 'telegram-link'), 200, {
      ok: true,
      url: 'https://t.me/synthetic_bot?start=fixture',
    });
    expect(mocks.save).toHaveBeenCalledWith(expect.anything(), mocks.actor, { timezone: 'UTC' });
    await result(await notificationPost(post(), 'missing'), 404, { ok: false, error: 'missing' });
  });
  for (const role of ['guest', 'fan', 'vip', 'moderator', 'artist', 'admin']) {
    it(`${role} can only preview or schedule announcements with editorial capability`, async () => {
      mocks.actor = role === 'guest' ? null : { id: 7, roles: [role] };
      const permitted = role === 'artist' || role === 'admin';
      for (const action of ['announcement-preview', 'announcement-schedule']) {
        const response = await notificationPost(post(announcement), action);
        expect(response.status).toBe(permitted ? 200 : role === 'guest' ? 401 : 403);
        expect(response.headers.get('cache-control')).toBe('private, no-store');
        if (permitted && action === 'announcement-preview')
          expect(await response.json()).toEqual({
            ok: true,
            ru: announcement.ru,
            uk: announcement.uk,
          });
      }
      expect(mocks.schedule).toHaveBeenCalledTimes(permitted ? 1 : 0);
    });
  }
  it('rejects invalid bilingual announcement content before scheduling', async () => {
    mocks.actor = { id: 7, roles: ['artist'] };
    await result(
      await notificationPost(
        post({ ...announcement, uk: { title: 'Ы', body: 'Текст' } }),
        'announcement-preview',
      ),
      400,
      { ok: false, error: 'validation' },
    );
    expect(mocks.schedule).not.toHaveBeenCalled();
  });
});

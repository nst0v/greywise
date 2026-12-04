import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  user: null as null | { id: number; roles: string[] },
  headers: new Headers(),
  publish: vi.fn(),
  order: vi.fn(),
  copy: vi.fn(),
  save: vi.fn(),
  cookie: vi.fn(),
}));
vi.mock('next/headers', () => ({
  headers: () => mocks.headers,
  cookies: () => ({ set: mocks.cookie }),
}));
vi.mock('@/lib/payload', () => ({
  getPayloadClient: () => ({
    auth: () => ({ user: mocks.user }),
  }),
}));
vi.mock('@/lib/rate-limit', () => ({ checkWriteRateLimit: () => ({ allowed: true }) }));
vi.mock('@/modules/auth/guards', async (original) => {
  const actual = await original<typeof import('@/modules/auth/guards')>();
  return {
    ...actual,
    requireRole: (_headers: Headers, roles: string[]) => {
      actual.authorizeRole(mocks.user, roles as Parameters<typeof actual.authorizeRole>[1]);
      return { payload: {}, user: mocks.user };
    },
  };
});
vi.mock('@/modules/admin-center/publication', () => ({ publishBilingualPost: mocks.publish }));
vi.mock('@/modules/admin-center/reels', () => ({ reorderReels: mocks.order }));
vi.mock('@/modules/content/copy', () => ({ copyMissingRussianFields: mocks.copy }));
vi.mock('@/modules/identity/preferences', async (original) => ({
  ...(await original<typeof import('@/modules/identity/preferences')>()),
  saveUserPreferences: mocks.save,
}));

import { env } from '@/lib/env';
import { publishQuickPost, saveReelOrder } from '@/modules/admin-center/actions';
import { copyRuToUkAction } from '@/modules/content/copy-actions';
import { setLocalePreference } from '@/modules/identity/locale-actions';

import { scannerRoles } from './collection-matrix';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user = null;
  mocks.headers = new Headers({ origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin });
  mocks.publish.mockResolvedValue({ ok: true, id: 1 });
  mocks.order.mockResolvedValue(undefined);
  mocks.copy.mockResolvedValue({ ok: true, copied: true });
  mocks.save.mockResolvedValue(undefined);
});

describe('every authored server action: six-role authorization and CSRF boundary', () => {
  for (const role of scannerRoles) {
    it(`${role}: delegates only the permitted actions with the authenticated identity`, async () => {
      mocks.user = role === 'guest' ? null : { id: 2147483000, roles: [role] };
      const editorial = role === 'artist' || role === 'admin';
      const staff = editorial || role === 'moderator';
      expect((await publishQuickPost({})).ok).toBe(editorial);
      expect((await saveReelOrder({})).ok).toBe(editorial);
      expect((await copyRuToUkAction({ collection: 'pages', id: 1 })).ok).toBe(staff);
      expect(await setLocalePreference('uk')).toEqual({ ok: true });
      expect(mocks.publish).toHaveBeenCalledTimes(editorial ? 1 : 0);
      expect(mocks.order).toHaveBeenCalledTimes(editorial ? 1 : 0);
      expect(mocks.copy).toHaveBeenCalledTimes(staff ? 1 : 0);
      expect(mocks.save).toHaveBeenCalledTimes(role === 'guest' ? 0 : 1);
      if (staff)
        expect(mocks.copy).toHaveBeenCalledWith(expect.anything(), mocks.user, {
          collection: 'pages',
          id: 1,
        });
    });
    for (const origin of [undefined, 'https://foreign.invalid']) {
      it(`${role}: rejects ${origin ?? 'missing'} Origin before any side effect`, async () => {
        mocks.user = role === 'guest' ? null : { id: 2147483000, roles: [role] };
        mocks.headers = new Headers(origin ? { origin } : {});
        expect((await publishQuickPost({})).ok).toBe(false);
        expect((await saveReelOrder({})).ok).toBe(false);
        expect((await copyRuToUkAction({ collection: 'pages', id: 1 })).ok).toBe(false);
        expect((await setLocalePreference('uk')).ok).toBe(false);
        for (const effect of [mocks.publish, mocks.order, mocks.copy, mocks.save, mocks.cookie])
          expect(effect).not.toHaveBeenCalled();
      });
    }
  }
});

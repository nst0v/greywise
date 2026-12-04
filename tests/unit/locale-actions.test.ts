import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  rateLimit: vi.fn(),
  save: vi.fn(),
  setCookie: vi.fn(),
  headers: vi.fn(),
  copy: vi.fn(),
}));
vi.mock('next/headers', () => ({
  headers: mocks.headers,
  cookies: () => ({ set: mocks.setCookie }),
}));
vi.mock('@/lib/env', () => ({ env: { NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' } }));
vi.mock('@/lib/payload', () => ({ getPayloadClient: () => ({ auth: mocks.auth }) }));
vi.mock('@/lib/rate-limit', () => ({ checkWriteRateLimit: mocks.rateLimit }));
vi.mock('@/modules/identity/preferences', async (original) => {
  const originalPreferences = await original<typeof import('@/modules/identity/preferences')>();
  return { ...originalPreferences, saveUserPreferences: mocks.save };
});

vi.mock('@/modules/content/copy', () => ({ copyMissingRussianFields: mocks.copy }));

import { copyRuToUkAction } from '@/modules/content/copy-actions';
import { setLocalePreference } from '@/modules/identity/locale-actions';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ user: null });
  mocks.rateLimit.mockResolvedValue({ allowed: true });
  mocks.headers.mockResolvedValue(new Headers({ origin: 'http://localhost:3000' }));
});

describe('locale preference server action', () => {
  it('rejects a missing Origin before changing an account or cookie', async () => {
    mocks.headers.mockResolvedValueOnce(new Headers());
    expect(await setLocalePreference('ru')).toEqual({ ok: false, error: 'validation' });
    expect(mocks.rateLimit).not.toHaveBeenCalled();
    expect(mocks.setCookie).not.toHaveBeenCalled();
  });
  it('sets a persistent, protected cookie for anonymous visitors', async () => {
    expect(await setLocalePreference('uk')).toEqual({ ok: true });
    expect(mocks.save).not.toHaveBeenCalled();
    expect(mocks.setCookie).toHaveBeenCalledWith(
      'NEXT_LOCALE',
      'uk',
      expect.objectContaining({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: 31536000 }),
    );
    expect(mocks.setCookie).toHaveBeenCalledWith(
      'payload-lng',
      'uk',
      expect.objectContaining({ httpOnly: true }),
    );
  });
  it('updates only the authenticated user before setting cookies', async () => {
    const user = { id: 7, roles: ['moderator'], locale: 'ru' };
    mocks.auth.mockResolvedValue({ user });
    expect(await setLocalePreference('uk')).toEqual({ ok: true });
    expect(mocks.save).toHaveBeenCalledWith(user, { locale: 'uk' });
  });
  it('rejects malformed locale input and foreign origins', async () => {
    expect(await setLocalePreference('ua')).toEqual({ ok: false, error: 'validation' });
    mocks.headers.mockResolvedValue(new Headers({ origin: 'https://foreign.invalid' }));
    expect(await setLocalePreference('ru')).toEqual({ ok: false, error: 'validation' });
    expect(mocks.auth).not.toHaveBeenCalled();
    expect(mocks.setCookie).not.toHaveBeenCalled();
  });
  it('fails closed on rate limiting and dependency failure', async () => {
    mocks.rateLimit.mockResolvedValue({ allowed: false });
    expect(await setLocalePreference('ru')).toEqual({ ok: false, error: 'rateLimit' });
    mocks.rateLimit.mockRejectedValue(new Error('offline'));
    expect(await setLocalePreference('ru')).toEqual({ ok: false, error: 'unavailable' });
    expect(mocks.auth).not.toHaveBeenCalled();
    expect(mocks.setCookie).not.toHaveBeenCalled();
  });
  it('does not claim success or change cookies when account persistence fails', async () => {
    mocks.auth.mockResolvedValue({ user: { id: 7 } });
    mocks.save.mockRejectedValueOnce(new Error('write failed'));
    expect(await setLocalePreference('uk')).toEqual({ ok: false, error: 'unavailable' });
    expect(mocks.setCookie).not.toHaveBeenCalled();
  });
});

describe('admin translation copy action', () => {
  it('rejects a missing Origin before authentication or copying', async () => {
    mocks.headers.mockResolvedValueOnce(new Headers());
    expect(await copyRuToUkAction({ collection: 'media', id: 1 })).toEqual({
      ok: false,
      error: 'validation',
    });
    expect(mocks.rateLimit).not.toHaveBeenCalled();
    expect(mocks.copy).not.toHaveBeenCalled();
  });
  it('requires validated document identity and a staff session', async () => {
    expect(await copyRuToUkAction({ collection: 'users', id: 1 })).toEqual({
      ok: false,
      error: 'validation',
    });
    expect(await copyRuToUkAction({ collection: 'pages', id: -1 })).toEqual({
      ok: false,
      error: 'validation',
    });
    expect(await copyRuToUkAction({ collection: 'pages', id: 1 })).toEqual({
      ok: false,
      error: 'forbidden',
    });
    expect(mocks.copy).not.toHaveBeenCalled();
  });
  it('passes only the validated document and authenticated staff identity', async () => {
    const user = { id: 7, roles: ['moderator'], locale: 'ru' };
    mocks.auth.mockResolvedValue({ user });
    mocks.copy.mockResolvedValueOnce({ ok: true, copied: true });
    expect(await copyRuToUkAction({ collection: 'pages', id: 12, user: { id: 1 } })).toEqual({
      ok: true,
      copied: true,
    });
    expect(mocks.copy).toHaveBeenCalledWith(expect.objectContaining({ auth: mocks.auth }), user, {
      collection: 'pages',
      id: 12,
    });
  });
  it('rejects cross-origin writes and closes on rate limit or copy failure', async () => {
    mocks.headers.mockResolvedValueOnce(new Headers({ origin: 'https://foreign.invalid' }));
    expect(await copyRuToUkAction({ collection: 'media', id: 1 })).toEqual({
      ok: false,
      error: 'validation',
    });
    mocks.rateLimit.mockResolvedValueOnce({ allowed: false });
    expect(await copyRuToUkAction({ collection: 'media', id: 1 })).toEqual({
      ok: false,
      error: 'unavailable',
    });
    mocks.auth.mockResolvedValue({ user: { id: 7, roles: ['moderator'] } });
    mocks.copy.mockRejectedValueOnce(new Error('database offline'));
    expect(await copyRuToUkAction({ collection: 'pages', id: 1 })).toEqual({
      ok: false,
      error: 'unavailable',
    });
  });
});

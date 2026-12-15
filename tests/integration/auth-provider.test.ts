import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const fixture = vi.hoisted(() => ({
  bot: '123456789:telegram-test-token-not-a-real-secret',
  username: 'greywiese_test_bot',
  webhookSecret: 'telegram-webhook-test-secret-not-real-0000',
}));
vi.mock('@/lib/env', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/env')>();
  return {
    ...actual,
    env: {
      ...actual.env,
      TELEGRAM_BOT_TOKEN: fixture.bot,
      TELEGRAM_BOT_USERNAME: fixture.username,
      TELEGRAM_WEBHOOK_SECRET: fixture.webhookSecret,
      TRUST_PROXY_HEADERS: true,
    },
  };
});

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getReadyRedis } from '@/lib/redis';
import { getAccountSettings, getPublicProfile } from '@/modules/account/profile';
import { updateProfile } from '@/modules/account/service';
import { connectEmail, verifyLinkedEmail } from '@/modules/auth/email-link';
import { handleAuthPost } from '@/modules/auth/http';
import { authenticatePassword } from '@/modules/auth/local-login';
import {
  handleNativeLogin,
  handleNativeLogout,
  handleNativeRefresh,
} from '@/modules/auth/native-endpoints';
import { getRegistrationTerms } from '@/modules/auth/registration-terms';
import { runAuthAction } from '@/modules/auth/service';
import { logoutOtherSessions, refreshSession, revokeAllSessions } from '@/modules/auth/sessions';
import {
  handleTelegramWebhook,
  pollTelegramChallenge,
  startTelegramChallenge,
} from '@/modules/auth/telegram-deeplink';
import { getBadgeState } from '@/modules/badges/read';

import { deleteFixtureAccounts } from '../helpers/account-fixtures';
import { issueFixtureSession as issueSession } from '../helpers/auth-session';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
let user: User;
let cookie: string;
const extraUsers: User[] = [];
const telegramId = randomInt(100_000_000, 900_000_000);
const usedHashes: string[] = [];
const emailMessages: string[] = [];
const origin = new URL(env.NEXT_PUBLIC_SITE_URL).origin;
const requestHeaders = (cookieValue?: string, ip = '198.51.100.91') =>
  new Headers({
    origin,
    'sec-fetch-site': 'same-origin',
    'x-forwarded-for': ip,
    ...(cookieValue ? { cookie: cookieValue.split(';')[0] ?? '' } : {}),
  });
function telegramPayload(name = 'Fixture') {
  const data = { id: telegramId, auth_date: Math.floor(Date.now() / 1000), first_name: name };
  const check = Object.entries(data)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');
  const hash = createHmac('sha256', createHash('sha256').update(fixture.bot).digest())
    .update(check)
    .digest('hex');
  usedHashes.push(hash);
  return { ...data, hash };
}
function responseCookie(result: Awaited<ReturnType<typeof runAuthAction>>) {
  if (!('cookie' in result) || typeof result.cookie !== 'string')
    throw new Error('Expected an authentication cookie');
  return result.cookie;
}

beforeAll(async () => {
  payload = await getPayloadClient();
  const captureEmail = vi.fn(async (message: { html?: unknown }) => {
    if (typeof message.html === 'string') emailMessages.push(message.html);
    return { messageId: 'test.invalid' };
  });
  vi.spyOn(payload, 'sendEmail').mockImplementation(captureEmail);
  vi.spyOn(payload.email, 'sendEmail').mockImplementation(captureEmail);
  const realFetch = globalThis.fetch;
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (url, options) => {
      if (String(url).startsWith('https://api.pwnedpasswords.com/range/'))
        return new Response(`${'0'.repeat(35)}:0`);
      if (String(url).startsWith(`https://api.telegram.org/bot${fixture.bot}/`))
        return Response.json({ ok: true });
      return realFetch(url, options);
    }),
  );
}, 30_000);

afterAll(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  try {
    if (payload) {
      const ids = extraUsers.map((extra) => extra.id);
      if (user) ids.push(user.id);
      await deleteFixtureAccounts(payload, ids);
    }
  } finally {
    const redis = await getReadyRedis();
    if (usedHashes.length)
      await redis.del(...usedHashes.map((hash) => `auth:telegram:used:${hash}`));
    await redis.quit();
    if (payload) await payload.destroy();
  }
});

describe('real Payload Telegram sign-in and linked credentials', () => {
  it('creates a fan through the custom Telegram strategy and issues an httpOnly Payload session', async () => {
    const result = await runAuthAction(
      'telegram',
      { locale: 'uk', telegram: telegramPayload() },
      requestHeaders(),
    );
    cookie = responseCookie(result);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(result.body).toMatchObject({ ok: true, next: '/uk/onboarding' });
    const authenticated = await payload.auth({ headers: requestHeaders(cookie) });
    expect(authenticated.user?.telegramId).toBe(String(telegramId));
    if (!authenticated.user) throw new Error('No authenticated fan');
    user = authenticated.user;
    expect(user.roles).toEqual(['fan']);
    expect(user.emailLoginEnabled).toBe(false);
    expect(user.locale).toBe('uk');
  });
  it('rejects replay at the full service boundary without creating another account', async () => {
    const first = telegramPayload('Replay fixture');
    await runAuthAction(
      'telegram',
      { locale: 'uk', telegram: first },
      requestHeaders(undefined, '198.51.100.92'),
    );
    await expect(
      runAuthAction(
        'telegram',
        { locale: 'uk', telegram: first },
        requestHeaders(undefined, '198.51.100.93'),
      ),
    ).rejects.toMatchObject({ code: 'invalidTelegram' });
    const matches = await payload.find({
      collection: 'users',
      where: { telegramId: { equals: String(telegramId) } },
      overrideAccess: true,
      limit: 1,
      depth: 0,
    });
    expect(matches.totalDocs).toBe(1);
  });
  it('binds deep-link confirmation to its browser and Telegram sender, then consumes it once', async () => {
    const challenge = await startTelegramChallenge({ locale: 'uk', link: false }, requestHeaders());
    const input = { locale: 'uk' as const, challenge: challenge.body.challenge };
    const browser = requestHeaders(challenge.cookie);
    expect(challenge.body.url).toContain(`https://t.me/${fixture.username}?start=`);
    await expect(pollTelegramChallenge(input, requestHeaders())).rejects.toMatchObject({
      code: 'expired',
    });
    const binderName = challenge.cookie.split('=')[0];
    await expect(
      pollTelegramChallenge(input, requestHeaders(`${binderName}=wrong`)),
    ).rejects.toMatchObject({ code: 'expired' });
    await expect(pollTelegramChallenge(input, browser)).resolves.toMatchObject({
      body: { pending: true },
    });
    const webhook = new Headers({ 'x-telegram-bot-api-secret-token': fixture.webhookSecret });
    const message = {
      message: {
        text: `/start ${input.challenge}`,
        chat: { id: telegramId },
        from: { id: telegramId },
      },
    };
    await expect(handleTelegramWebhook(message, new Headers())).rejects.toMatchObject({
      code: 'forbidden',
    });
    await handleTelegramWebhook(message, webhook);
    await handleTelegramWebhook(
      {
        callback_query: {
          id: 'test-invalid-sender',
          data: `auth:${input.challenge}`,
          from: { id: telegramId + 1 },
        },
      },
      webhook,
    );
    await expect(pollTelegramChallenge(input, browser)).resolves.toMatchObject({
      body: { pending: true },
    });
    await handleTelegramWebhook(
      {
        callback_query: {
          id: 'test-confirm',
          data: `auth:${input.challenge}`,
          from: { id: telegramId },
        },
      },
      webhook,
    );
    await handleTelegramWebhook(message, webhook);
    const redis = await getReadyRedis();
    expect(await redis.ttl(`auth:telegram:challenge:${input.challenge}`)).toBeGreaterThan(0);
    const result = await pollTelegramChallenge(input, browser);
    expect(result.body).toMatchObject({ ok: true, next: '/uk/onboarding' });
    cookie = responseCookie(result);
    expect((await payload.auth({ headers: requestHeaders(cookie) })).user?.id).toBe(user.id);
    await expect(pollTelegramChallenge(input, browser)).rejects.toMatchObject({ code: 'expired' });
    await handleTelegramWebhook(message, webhook);
    expect(await redis.exists(`auth:telegram:challenge:${input.challenge}`)).toBe(0);
  });
  it('revokes other devices through Payload auth while keeping a rotated current cookie', async () => {
    const other = await issueSession(payload, user, true, requestHeaders());
    const current = await logoutOtherSessions(payload, user, requestHeaders(cookie));
    cookie = current.cookie;
    expect((await payload.auth({ headers: requestHeaders(other.cookie) })).user).toBeNull();
    const authenticated = await payload.auth({ headers: requestHeaders(cookie) });
    expect(authenticated.user?.id).toBe(user.id);
    expect(authenticated.user?.sessionVersion).toBeGreaterThan(0);
    expect(authenticated.user?.sessions).toHaveLength(1);
    if (authenticated.user) user = authenticated.user;
  });
  it('invalidates pending email proofs when a newer password/link request replaces them', async () => {
    const suffix = randomBytes(6).toString('hex');
    const emailA = `link-a-${suffix}@fan.invalid`;
    const emailB = `link-b-${suffix}@fan.invalid`;
    const first = await connectEmail(
      { locale: 'uk', email: emailA, password: randomBytes(24).toString('base64url') },
      requestHeaders(cookie),
    );
    const tokenA = emailMessages.at(-1)?.match(/email-link\.[a-f0-9]{64}/u)?.[0];
    if (!tokenA) throw new Error('First verification email missing');
    expect((await payload.auth({ headers: requestHeaders(cookie) })).user).toBeNull();
    const secondPassword = randomBytes(24).toString('base64url');
    const second = await connectEmail(
      { locale: 'uk', email: emailB, password: secondPassword },
      requestHeaders(first.cookie),
    );
    cookie = second.cookie;
    const tokenB = emailMessages.at(-1)?.match(/email-link\.[a-f0-9]{64}/u)?.[0];
    if (!tokenB) throw new Error('Second verification email missing');
    expect(tokenB).not.toBe(tokenA);
    await expect(verifyLinkedEmail(payload, tokenA)).rejects.toMatchObject({ code: 'expired' });
    expect(
      (await payload.findByID({ collection: 'users', id: user.id, overrideAccess: true }))
        .emailLoginEnabled,
    ).toBe(false);
    await verifyLinkedEmail(payload, tokenB);
    const linked = await payload.findByID({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
    });
    expect(linked.email).toBe(emailB);
    expect(linked.emailLoginEnabled).toBe(true);
    expect(linked._verified).toBe(true);
    const login = await payload.login({
      collection: 'users',
      data: { email: emailB, password: secondPassword },
    });
    expect(login.user?.id).toBe(user.id);
    await expect(verifyLinkedEmail(payload, tokenB)).rejects.toMatchObject({ code: 'expired' });
  });
  it('resets a verified fan password after XP was earned and revokes existing sessions', async () => {
    const current = await payload.findByID({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      depth: 0,
    });
    await payload.db.drizzle.execute(sql`UPDATE users SET xp=13 WHERE id=${user.id}`);
    await runAuthAction(
      'forgot',
      { locale: 'uk', email: current.email },
      requestHeaders(undefined, '198.51.100.96'),
    );
    const token = emailMessages.at(-1)?.match(/auth\/reset\?token=([^"&<]+)/u)?.[1];
    if (!token) throw new Error('Reset email missing');
    const password = randomBytes(24).toString('base64url');
    const reset = await runAuthAction(
      'reset',
      { locale: 'uk', token, password },
      requestHeaders(undefined, '198.51.100.97'),
    );
    expect(reset.body).toMatchObject({ ok: true });
    expect((await payload.auth({ headers: requestHeaders(cookie) })).user).toBeNull();
    const fresh = await payload.findByID({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      depth: 0,
    });
    expect(fresh.xp).toBe(13);
    const signedIn = await runAuthAction(
      'login',
      { locale: 'uk', email: current.email, password, remember: false },
      requestHeaders(undefined, '198.51.100.98'),
    );
    cookie = responseCookie(signedIn);
    expect(cookie).not.toContain('Max-Age=');
    expect((await payload.auth({ headers: requestHeaders(cookie) })).user?.id).toBe(user.id);
  });
  it('ordinary Payload password changes increment sessionVersion and invalidate an old cookie', async () => {
    const authenticated = (await payload.auth({ headers: requestHeaders(cookie) })).user;
    if (!authenticated) throw new Error('Expected authenticated session');
    const changed = await payload.update({
      collection: 'users',
      id: user.id,
      user: authenticated,
      overrideAccess: false,
      context: { skipPasswordBreachCheck: true },
      data: { password: randomBytes(24).toString('base64url') },
      depth: 0,
    });
    expect(changed.sessionVersion).toBe((authenticated.sessionVersion ?? 0) + 1);
    expect((await payload.auth({ headers: requestHeaders(cookie) })).user).toBeNull();
  });
  it('does not roll sessionVersion back when logout interrupts an authenticated login snapshot', async () => {
    const password = randomBytes(24).toString('base64url');
    const suffix = randomBytes(8).toString('hex');
    const fan = await payload.create({
      collection: 'users',
      overrideAccess: true,
      context: { skipPasswordBreachCheck: true },
      disableVerificationEmail: true,
      data: {
        nickname: `race_${suffix}`,
        email: `race-${suffix}@fan.invalid`,
        password,
        _verified: true,
        emailLoginEnabled: true,
        roles: ['fan'],
        locale: 'ru',
        timezone: 'UTC',
      },
    });
    extraUsers.push(fan);
    const originalRead = payload.db.findOne.bind(payload.db);
    let notifySnapshot = () => {};
    let resumeSnapshot = () => {};
    const snapshotRead = new Promise<void>((resolve) => {
      notifySnapshot = resolve;
    });
    const continueLogin = new Promise<void>((resolve) => {
      resumeSnapshot = resolve;
    });
    let paused = false;
    const spy = vi.spyOn(payload.db, 'findOne').mockImplementation(async (args) => {
      const doc = await originalRead(args);
      if (
        !paused &&
        args.collection === 'users' &&
        JSON.stringify(args.where).includes(fan.email)
      ) {
        paused = true;
        notifySnapshot();
        await continueLogin;
      }
      return doc;
    });
    try {
      const pending = runAuthAction(
        'login',
        { locale: 'ru', email: fan.email, password, remember: true },
        requestHeaders(undefined, '198.51.100.101'),
      ).then(
        () => null,
        (error: unknown) => error,
      );
      await snapshotRead;
      await revokeAllSessions(payload, fan);
      resumeSnapshot();
      await expect(pending).resolves.toMatchObject({ code: 'credentials' });
      const current = await payload.findByID({
        collection: 'users',
        id: fan.id,
        overrideAccess: true,
        depth: 0,
      });
      expect(current.sessionVersion).toBe((fan.sessionVersion ?? 0) + 1);
      expect(current.sessions).toHaveLength(0);
      const next = await authenticatePassword(
        payload,
        { email: fan.email, password },
        requestHeaders(),
      );
      const session = await issueSession(payload, next, false, requestHeaders());
      expect((await payload.auth({ headers: requestHeaders(session.cookie) })).user?.id).toBe(
        fan.id,
      );
      const refreshed = await refreshSession(payload, next, requestHeaders(session.cookie));
      expect(refreshed.cookie).not.toContain('Max-Age=');
    } finally {
      resumeSnapshot();
      spy.mockRestore();
    }
  });
  it('keeps native admin-compatible login/refresh/logout responses on the safe session path', async () => {
    const fan = extraUsers[0];
    if (!fan) throw new Error('Race fixture missing');
    const password = randomBytes(24).toString('base64url');
    await payload.update({
      collection: 'users',
      id: fan.id,
      overrideAccess: true,
      context: { skipPasswordBreachCheck: true },
      data: { password },
    });
    const request = await createLocalReq(
      {
        req: {
          headers: requestHeaders(),
          data: { email: fan.email, password },
          url: origin + '/api/users/login',
          method: 'POST',
        },
      },
      payload,
    );
    const configured = payload.collections.users?.config.endpoints;
    expect(
      configured && configured.filter((endpoint) => endpoint.path === '/login').length,
    ).toBeGreaterThanOrEqual(2);
    const loggedIn = await handleNativeLogin(request);
    expect(loggedIn.status).toBe(200);
    const body = (await loggedIn.json()) as {
      user?: { id?: number };
      token?: string;
      exp?: number;
    };
    expect(body.user?.id).toBe(fan.id);
    expect(body.token).toBeTypeOf('string');
    expect(body.exp).toBeGreaterThan(Date.now() / 1000);
    const currentCookie = loggedIn.headers.get('set-cookie');
    if (!currentCookie) throw new Error('Native login cookie missing');
    const refresh = await handleNativeRefresh(
      await createLocalReq(
        {
          req: {
            headers: requestHeaders(currentCookie),
            url: origin + '/api/users/refresh-token',
            method: 'POST',
          },
        },
        payload,
      ),
    );
    expect(refresh.status).toBe(200);
    expect(await refresh.json()).toMatchObject({ setCookie: true, user: { id: fan.id } });
    const latestCookie = refresh.headers.get('set-cookie');
    if (!latestCookie) throw new Error('Native refresh cookie missing');
    const logout = await handleNativeLogout(
      await createLocalReq(
        {
          req: {
            headers: requestHeaders(latestCookie),
            url: origin + '/api/users/logout',
            method: 'POST',
          },
        },
        payload,
      ),
    );
    expect(logout.status).toBe(200);
    expect((await payload.auth({ headers: requestHeaders(latestCookie) })).user).toBeNull();
    for (let attempt = 0; attempt < 5; attempt++)
      await expect(
        authenticatePassword(
          payload,
          { email: fan.email, password: 'wrong-password' },
          requestHeaders(),
        ),
      ).rejects.toThrow();
    const lockState = await payload.findByID({
      collection: 'users',
      id: fan.id,
      overrideAccess: true,
      showHiddenFields: true,
    });
    expect(lockState.loginAttempts).toBeGreaterThanOrEqual(5);
    expect(new Date(lockState.lockUntil ?? 0).getTime()).toBeGreaterThan(Date.now());
    await expect(
      authenticatePassword(payload, { email: fan.email, password }, requestHeaders()),
    ).rejects.toThrow();
    expect(payload.collections.users?.config.auth.useSessions).toBe(true);
  });
});

describe('registration at the HTTP boundary', () => {
  it.each(['ru', 'uk'] as const)(
    'opens one private %s account only after email confirmation',
    async (locale) => {
      const { consentPdVersion, consentRulesVersion } = await getRegistrationTerms(payload, locale);
      const suffix = randomBytes(4).toString('hex');
      const password = randomBytes(24).toString('base64url');
      const nickname = 'reader_' + suffix;
      const data = {
        locale,
        email: `reader-${suffix}@fan.invalid`,
        nickname,
        birthDate: '2000-02-29',
        password,
        passwordConfirm: password,
        consentPd: true,
        consentRules: true,
        consentPdVersion,
        consentRulesVersion,
        ...(locale === 'ru' ? { instagram: '@Photo_' + suffix, gender: 'female' } : {}),
      };
      const headers = requestHeaders(
        undefined,
        `2001:db8::${suffix.slice(0, 4)}:${suffix.slice(4)}`,
      );
      const post = (
        action: 'register' | 'confirm-registration',
        changes: Record<string, unknown> = {},
      ) =>
        handleAuthPost(
          new Request(origin + '/api/auth/' + action, {
            method: 'POST',
            headers,
            body: JSON.stringify({ ...data, ...changes }),
          }),
          action,
        );
      const before = emailMessages.length;
      for (const [changes, error] of [
        [{ passwordConfirm: password + 'x' }, 'passwordMismatch'],
        [{ consentPd: false }, 'rulesRequired'],
        [{ consentRulesVersion: 'obsolete' }, 'rulesRequired'],
        [{ birthDate: new Date().toISOString().slice(0, 10) }, 'tooYoung'],
        [{ birthDate: '2001-02-29' }, 'invalidBirthDate'],
        [{ instagram: '@@invalid' }, 'invalidInstagram'],
      ] as const) {
        const rejected = await post('register', changes);
        expect(rejected.ok).toBe(false);
        expect(rejected.headers.has('set-cookie')).toBe(false);
        expect(await rejected.json()).toMatchObject({ ok: false, error });
      }
      expect(emailMessages).toHaveLength(before);
      const sent = await post('register');
      expect(await sent.json()).toEqual({ ok: true, sent: true });
      expect(sent.headers.has('set-cookie')).toBe(false);
      expect(emailMessages).toHaveLength(before + 1);
      const code = emailMessages.at(-1)?.match(/>([0-9]{6})</u)?.[1];
      if (!code) throw new Error('Missing registration email code');
      const changed = await post('confirm-registration', { code, nickname: 'other_' + suffix });
      expect(changed.headers.has('set-cookie')).toBe(false);
      expect(await changed.json()).toEqual({ ok: false, error: 'invalidCode' });
      const pending = await payload.count({
        collection: 'users',
        overrideAccess: true,
        where: { email: { equals: data.email } },
      });
      expect(pending.totalDocs).toBe(0);
      const confirmed = await post('confirm-registration', { code });
      expect(await confirmed.json()).toEqual({ ok: true, next: '/' + locale + '/account' });
      const session = confirmed.headers.get('set-cookie');
      if (!session) throw new Error('Missing session after confirmation');
      const signedIn = requestHeaders(session);
      const { user: fan } = await payload.auth({ headers: signedIn });
      if (!fan) throw new Error('Registration session was not recognized');
      extraUsers.push(fan);
      expect(fan.roles).toEqual(['fan']);
      expect(fan.onboardingCompletedAt).toBeTruthy();
      expect(fan.consentPdVersion).toBe(consentPdVersion);
      expect(fan.consentRulesVersion).toBe(consentRulesVersion);
      const settings = await getAccountSettings(signedIn);
      expect(settings.user).toMatchObject({
        nickname,
        birthDate: data.birthDate,
        gender: locale === 'ru' ? 'female' : 'unspecified',
        instagram: locale === 'ru' ? 'photo_' + suffix : '',
      });
      // Check the first account view before a profile edit or a background job can grant anything.
      const state = await getBadgeState(signedIn, locale);
      const instagram = state.badges.find(({ code }) => code === 'linked-instagram');
      expect(instagram).toMatchObject({
        locked: !data.instagram,
        awardId: data.instagram ? expect.any(Number) : null,
      });
      expect(state.pendingUnlocks.filter(({ code }) => code === 'linked-instagram')).toHaveLength(
        data.instagram ? 1 : 0,
      );
      expect(settings.badges.filter(({ code }) => code === 'linked-instagram')).toEqual(
        data.instagram
          ? [{ id: instagram?.awardId, code: 'linked-instagram', title: instagram?.title }]
          : [],
      );
      if (data.instagram) expect(JSON.stringify(state)).not.toContain(settings.user.instagram);
      await updateProfile(signedIn, { privacy: { ...settings.user.privacy, publicProfile: true } });
      const visible = await getPublicProfile(nickname, locale);
      expect(visible?.nickname).toBe(nickname);
      for (const key of ['email', 'birthDate', 'birthYear', 'instagram', 'gender'])
        expect(visible).not.toHaveProperty(key);
      const replay = await post('confirm-registration', { code });
      expect(replay.headers.has('set-cookie')).toBe(false);
      expect(await replay.json()).toEqual({ ok: false, error: 'invalidCode' });
      const refreshed = await getBadgeState(signedIn, locale);
      expect(refreshed.badges.find(({ code }) => code === 'linked-instagram')).toEqual(instagram);
    },
    30_000,
  );
});

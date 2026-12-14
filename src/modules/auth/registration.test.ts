import { createHash, randomBytes, randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getReadyRedis } from '@/lib/redis';

import { deleteFixtureAccounts } from '../../../tests/helpers/account-fixtures';

import { renderRegistrationEmail } from './email';
import { handleAuthPost } from './http';
import { confirmRegistration, requestRegistrationCode } from './registration';
import { getRegistrationTerms } from './registration-terms';
import { authSchemas } from './schema';

import type { Payload } from 'payload';

let payload: Payload;
const headers = new Headers({ origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin });
const keys: string[] = [];
const created: number[] = [];
const mail = vi.fn(async (_message: { text?: unknown }) => ({ messageId: 'local.invalid' }));

async function fixture() {
  const email = `registration-${randomUUID()}@example.invalid`;
  const key = `auth:registration:${createHash('sha256').update(email).digest('hex')}`;
  keys.push(key, `${key}:send`);
  const { consentPdVersion, consentRulesVersion } = await getRegistrationTerms(payload, 'uk');
  const password = randomBytes(24).toString('hex');
  const data = authSchemas.register.parse({
    locale: 'uk',
    email,
    password,
    passwordConfirm: password,
    nickname: 'test_' + randomBytes(4).toString('hex'),
    instagram: '@City_lights',
    birthDate: '2000-02-29',
    gender: 'female',
    consentPd: true,
    consentRules: true,
    consentPdVersion,
    consentRulesVersion,
  });
  return { data, key };
}

function lastCode() {
  const text = mail.mock.calls.at(-1)?.[0].text;
  const code = typeof text === 'string' && /^([0-9]{6})$/mu.exec(text)?.[1];
  if (!code) throw new Error('Missing registration code');
  return code;
}

beforeAll(async () => {
  payload = await getPayloadClient();
  vi.spyOn(payload, 'sendEmail').mockImplementation(mail);
  vi.spyOn(payload.email, 'sendEmail').mockImplementation(mail);
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(`${'0'.repeat(35)}:0`)),
  );
}, 30_000);

afterAll(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  if (keys.length) await (await getReadyRedis()).del(...keys);
  if (!payload) return;
  try {
    await deleteFixtureAccounts(payload, created);
  } finally {
    await payload.destroy();
  }
}, 30_000);

describe('email registration', () => {
  it.each(['ru', 'uk'] as const)(
    'renders a copyable %s code including leading zeroes',
    async (locale) => {
      const message = await renderRegistrationEmail(locale, '001234');
      expect(message.text).toContain('001234');
      expect(message.html).toContain('>001234<');
      expect(message.html).toContain(`lang="${locale}"`);
      expect(message.html).not.toContain('token=');
      expect(message.subject).not.toContain('001234');
    },
  );

  it('requires the portal origin and rejects extra privileges, missing and malformed codes', async () => {
    const { data } = await fixture();
    const schema = authSchemas['confirm-registration'];
    for (const code of [undefined, '12345', '1234567', '12345x', 123456])
      expect(schema.safeParse({ ...data, code }).success).toBe(false);
    expect(schema.safeParse({ ...data, code: '000123', roles: ['admin'] }).success).toBe(false);
    const request = new Request(
      new URL('/api/auth/confirm-registration', env.NEXT_PUBLIC_SITE_URL),
      {
        method: 'POST',
        body: JSON.stringify({ ...data, code: '123456' }),
      },
    );
    expect((await handleAuthPost(request, 'confirm-registration')).status).toBe(403);
  });

  it('creates only one verified fan and never replaces an existing password', async () => {
    const { data, key } = await fixture();
    const before = mail.mock.calls.length;
    expect(await requestRegistrationCode(payload, data)).toEqual({
      body: { ok: true, sent: true },
    });
    const code = lastCode();
    const find = () =>
      payload.find({
        collection: 'users',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        showHiddenFields: true,
        where: { email: { equals: data.email } },
      });
    expect((await find()).totalDocs).toBe(0);
    const redis = await getReadyRedis();
    expect(await redis.ttl(key)).toBeGreaterThan(590);
    expect(await redis.ttl(key)).toBeLessThanOrEqual(600);
    expect(await redis.hgetall(key)).toEqual({
      proof: expect.stringMatching(/^[a-f0-9]{64}$/u),
      attempts: '5',
    });
    await expect(requestRegistrationCode(payload, data)).rejects.toMatchObject({ status: 429 });
    await expect(
      confirmRegistration(payload, { ...data, password: data.password + 'x', code }, headers),
    ).rejects.toMatchObject({ code: 'invalidCode' });
    for (const tampered of [
      { nickname: 'substitute' },
      { birthDate: '2002-01-01' },
      { instagram: 'elsewhere' },
    ])
      await expect(
        confirmRegistration(payload, { ...data, ...tampered, code }, headers),
      ).rejects.toMatchObject({ code: 'invalidCode' });
    const confirm = () => confirmRegistration(payload, { ...data, code }, headers);
    const results = await Promise.allSettled([confirm(), confirm()]);
    const { docs, totalDocs } = await find();
    for (const user of docs) created.push(user.id);
    expect(results).toContainEqual({
      status: 'fulfilled',
      value: {
        body: { ok: true, next: '/uk/account' },
        cookie: expect.stringMatching(/HttpOnly/iu),
      },
    });
    expect(results).toContainEqual({
      status: 'rejected',
      reason: expect.objectContaining({ code: 'invalidCode' }),
    });
    expect(totalDocs).toBe(1);
    expect(docs[0]).toMatchObject({
      roles: ['fan'],
      _verified: true,
      locale: 'uk',
      birthYear: 2000,
      birthDate: '2000-02-29',
      nickname: data.nickname,
      gender: 'female',
      instagram: 'city_lights',
      consentPdVersion: data.consentPdVersion,
      consentRulesVersion: data.consentRulesVersion,
      onboardingCompletedAt: expect.any(String),
      ageConfirmedMinimum: 16,
      adultConfirmedAt: null,
    });
    expect(docs[0]?.sessions).toHaveLength(1);
    await expect(requestRegistrationCode(payload, data)).rejects.toMatchObject({
      code: 'nicknameTaken',
    });
    expect(mail.mock.calls.length).toBe(before + 1);
    await expect(confirm()).rejects.toMatchObject({ code: 'invalidCode' });
    await redis.del(`${key}:send`);
    const changed = { ...(await fixture()).data, email: data.email };
    await requestRegistrationCode(payload, changed);
    await expect(
      confirmRegistration(payload, { ...changed, code: lastCode() }, headers),
    ).rejects.toMatchObject({ code: 'alreadyRegistered' });
    expect((await find()).docs[0]?.updatedAt).toBe(docs[0]?.updatedAt);
  }, 30_000);

  it('rejects an obsolete document version before sending a code', async () => {
    const { data } = await fixture();
    const before = mail.mock.calls.length;
    await expect(
      requestRegistrationCode(payload, { ...data, consentRulesVersion: 'obsolete' }),
    ).rejects.toMatchObject({ code: 'rulesRequired' });
    expect(mail.mock.calls.length).toBe(before);
  });

  it('limits guesses, replaces codes on resend and denies expired codes', async () => {
    const { data, key } = await fixture();
    const redis = await getReadyRedis();
    await requestRegistrationCode(payload, data);
    const code = lastCode();
    const reject = (candidate: string) =>
      expect(
        confirmRegistration(payload, { ...data, code: candidate }, headers),
      ).rejects.toMatchObject({ code: 'invalidCode' });
    const wrong = code === '000000' ? '000001' : '000000';
    for (let attempt = 0; attempt < 5; attempt++) await reject(wrong);
    await reject(code);
    expect(await redis.exists(key)).toBe(0);
    await redis.del(`${key}:send`);
    await requestRegistrationCode(payload, data);
    const earlier = lastCode();
    await redis.del(`${key}:send`);
    await requestRegistrationCode(payload, data);
    const fresh = lastCode();
    if (fresh !== earlier) await reject(earlier);
    await redis.expire(key, 0);
    await reject(fresh);
  });

  it('keeps the previous code when the mail server rejects a resend', async () => {
    const { data, key } = await fixture();
    const redis = await getReadyRedis();
    await requestRegistrationCode(payload, data);
    const active = await redis.hget(key, 'proof');
    await redis.del(`${key}:send`);
    mail.mockRejectedValueOnce(new Error('SMTP offline'));
    await expect(requestRegistrationCode(payload, data)).rejects.toThrow('SMTP offline');
    expect(await redis.hget(key, 'proof')).toBe(active);
  });
});

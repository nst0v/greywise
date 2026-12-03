import { createHash, createHmac } from 'node:crypto';

import { describe, expect, it, vi } from 'vitest';

import { verifyTelegramLogin } from './telegram';

const now = Date.UTC(2026, 11, 3, 12);
const bot = '123456:test-token-kept-inside-this-test';
function signed(overrides: Record<string, string | number> = {}) {
  const data = {
    id: 1001,
    auth_date: now / 1000,
    first_name: 'Тест',
    username: 'test_fan',
    ...overrides,
  };
  const text = Object.entries(data)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');
  return {
    ...data,
    hash: createHmac('sha256', createHash('sha256').update(bot).digest())
      .update(text)
      .digest('hex'),
  };
}
function replayStore() {
  const used = new Set<string>();
  return {
    set: vi.fn(async (key: string) => {
      if (used.has(key)) return null;
      used.add(key);
      return 'OK';
    }),
  };
}
describe('Telegram legacy widget verification', () => {
  it('accepts independently signed sorted data and preserves Unicode', async () => {
    const store = replayStore();
    const input = signed();
    expect(await verifyTelegramLogin(input, bot, store, now)).toEqual(input);
    expect(store.set).toHaveBeenCalledWith(
      `auth:telegram:used:${input.hash}`,
      '1',
      'EX',
      600,
      'NX',
    );
  });
  it.each([{ id: 1002 }, { first_name: 'Підміна' }, { auth_date: now / 1000 - 20 }])(
    'rejects tampering %j',
    async (changes) => {
      const store = replayStore();
      await expect(
        verifyTelegramLogin({ ...signed(), ...changes }, bot, store, now),
      ).rejects.toMatchObject({ code: 'invalidTelegram' });
      expect(store.set).not.toHaveBeenCalled();
    },
  );
  it.each([-301, 1])('rejects stale and future signed timestamps (%s seconds)', async (offset) => {
    await expect(
      verifyTelegramLogin(signed({ auth_date: now / 1000 + offset }), bot, replayStore(), now),
    ).rejects.toMatchObject({ code: 'invalidTelegram' });
  });
  it('accepts exactly the five-minute boundary', async () => {
    await expect(
      verifyTelegramLogin(signed({ auth_date: now / 1000 - 300 }), bot, replayStore(), now),
    ).resolves.toHaveProperty('id', 1001);
  });
  it('consumes each valid hash once including concurrent requests', async () => {
    const store = replayStore();
    const outcomes = await Promise.allSettled([
      verifyTelegramLogin(signed(), bot, store, now),
      verifyTelegramLogin(signed(), bot, store, now),
    ]);
    expect(outcomes.map((item) => item.status).sort()).toEqual(['fulfilled', 'rejected']);
  });
  it.each(['', 'abc', 'a'.repeat(63), 'z'.repeat(64)])(
    'rejects malformed hashes without timingSafeEqual throwing',
    async (hash) => {
      await expect(
        verifyTelegramLogin({ ...signed(), hash }, bot, replayStore(), now),
      ).rejects.toMatchObject({ code: 'invalidTelegram' });
    },
  );
  it('rejects extra unsigned fields and unsafe numeric identifiers', async () => {
    await expect(
      verifyTelegramLogin({ ...signed(), admin: true }, bot, replayStore(), now),
    ).rejects.toMatchObject({ code: 'invalidTelegram' });
    await expect(
      verifyTelegramLogin(signed({ id: Number.MAX_SAFE_INTEGER + 1 }), bot, replayStore(), now),
    ).rejects.toMatchObject({ code: 'invalidTelegram' });
  });
  it('fails closed when replay storage fails', async () => {
    await expect(
      verifyTelegramLogin(
        signed(),
        bot,
        { set: vi.fn().mockRejectedValue(new Error('offline')) },
        now,
      ),
    ).rejects.toThrow('offline');
  });
});

import { randomBytes, randomInt } from 'node:crypto';

import { afterAll, beforeAll, expect, it, vi } from 'vitest';

const fixture = vi.hoisted(() => ({
  secret: 'notification-bot-integration-test-not-real-0000',
  bot: '123456789:telegram-test-token-not-a-real-secret',
}));
vi.mock('@/lib/env', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/env')>();
  return {
    ...actual,
    env: {
      ...actual.env,
      TELEGRAM_BOT_TOKEN: fixture.bot,
      TELEGRAM_BOT_USERNAME: 'greywiese_test_bot',
      TELEGRAM_WEBHOOK_SECRET: fixture.secret,
    },
  };
});

import { POST } from '@/app/api/webhooks/telegram/route';
import { getPayloadClient } from '@/lib/payload';
import { getReadyRedis } from '@/lib/redis';
import { createTelegramNotificationLink } from '@/modules/notifications/telegram';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
const users: User[] = [];
const chat = randomInt(100_000_000, 900_000_000);
const transcript: Record<string, unknown>[] = [];
let blocked = false;
const request = (input: unknown, secret = fixture.secret) =>
  new Request('http://localhost:3000/api/webhooks/telegram', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': secret },
    body: JSON.stringify(input),
  });
const update = (text: string) => ({
  update_id: randomInt(1, 900_000),
  message: {
    text,
    from: { id: chat, language_code: 'ru' },
    chat: { id: chat },
  },
});

beforeAll(async () => {
  payload = await getPayloadClient();
  vi.spyOn(payload, 'sendEmail').mockResolvedValue({ messageId: 'notification-test.invalid' });
  vi.spyOn(payload.email, 'sendEmail').mockResolvedValue({
    messageId: 'notification-test.invalid',
  });
  const fetchOriginal = globalThis.fetch;
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (url, options) => {
      if (String(url).startsWith(`https://api.telegram.org/bot${fixture.bot}/`)) {
        const message: unknown = JSON.parse(String(options?.body));
        if (message && typeof message === 'object')
          transcript.push(message as Record<string, unknown>);
        return Response.json(blocked ? { ok: false, error_code: 403 } : { ok: true }, {
          status: blocked ? 403 : 200,
        });
      }
      return fetchOriginal(url, options);
    }),
  );
  for (const locale of ['uk', 'ru'] as const)
    users.push(
      await payload.create({
        collection: 'users',
        overrideAccess: true,
        depth: 0,
        context: { skipPasswordBreachCheck: true },
        data: {
          nickname: `notify_tg_${randomBytes(4).toString('hex')}`,
          email: `${randomBytes(8).toString('hex')}@example.invalid`,
          password: randomBytes(32).toString('base64url'),
          _verified: true,
          roles: ['fan'],
          locale,
          timezone: 'UTC',
          currency: 'EUR',
        },
      }),
    );
}, 30_000);

afterAll(async () => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  for (const user of users) {
    for (const collection of ['telegramLinks', 'notificationPrefs', 'authAuditLogs'] as const)
      await payload.delete({
        collection,
        overrideAccess: true,
        where: { user: { equals: user.id } },
      });
    await payload.delete({ collection: 'users', id: user.id, overrideAccess: true });
  }
  await (await getReadyRedis()).del(`notifications:telegram:commands:${chat}`);
  await payload?.destroy();
}, 30_000);

it('links a real account through the HTTP webhook, rejects replay/conflict, stores locale/settings and disables blocked delivery', async () => {
  const [user, other] = users;
  if (!user || !other) throw new Error('missing_notification_bot_fixture');
  const link = await createTelegramNotificationLink(payload, user);
  const start = new URL(link.url).searchParams.get('start');
  expect(start).toBeTruthy();
  expect((await POST(request(update(`/start ${start}`), 'wrong-secret'))).status).toBe(403);
  const results = await Promise.all([
    POST(request(update(`/start ${start}`))),
    POST(request(update(`/start ${start}`))),
  ]);
  expect(results.map((result) => result.status)).toEqual([200, 200]);
  expect(
    transcript.filter((item) => String(item.text).startsWith('Telegram підключено.')),
  ).toHaveLength(1);
  const linked = (
    await payload.find({
      collection: 'telegramLinks',
      overrideAccess: true,
      depth: 0,
      where: { user: { equals: user.id } },
      limit: 1,
    })
  ).docs[0];
  expect(linked).toMatchObject({
    chatId: String(chat),
    enabled: true,
    tokenHash: null,
    tokenExpiresAt: null,
  });
  expect(
    (await payload.findByID({ collection: 'users', id: user.id, overrideAccess: true, depth: 0 }))
      .telegramId,
  ).toBe(String(chat));
  const otherLink = await createTelegramNotificationLink(payload, other);
  await POST(request(update(`/start ${new URL(otherLink.url).searchParams.get('start')}`)));
  expect(
    (
      await payload.find({
        collection: 'telegramLinks',
        overrideAccess: true,
        depth: 0,
        where: { user: { equals: other.id } },
        limit: 1,
      })
    ).docs[0]?.enabled,
  ).toBe(false);
  expect((await POST(request(update('/language ru')))).status).toBe(200);
  expect(
    (await payload.findByID({ collection: 'users', id: user.id, overrideAccess: true, depth: 0 }))
      .locale,
  ).toBe('ru');
  const toggle = {
    update_id: randomInt(1, 900_000),
    callback_query: {
      id: 'fixture-callback',
      data: 'notify:reply:0',
      from: { id: chat },
      message: { chat: { id: chat } },
    },
  };
  expect((await POST(request(toggle))).status).toBe(200);
  expect(
    (
      await payload.find({
        collection: 'notificationPrefs',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: {
          user: { equals: user.id },
          channel: { equals: 'telegram' },
          type: { equals: 'reply' },
        },
      })
    ).docs[0]?.enabled,
  ).toBe(false);
  blocked = true;
  expect((await POST(request(update('/settings')))).status).toBe(200);
  expect(
    (
      await payload.findByID({
        collection: 'telegramLinks',
        id: linked?.id ?? 0,
        overrideAccess: true,
        depth: 0,
      })
    ).enabled,
  ).toBe(false);
}, 30_000);

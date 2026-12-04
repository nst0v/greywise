import { createHash } from 'node:crypto';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fixture = vi.hoisted(() => ({
  secret: 'telegram-notification-test-secret-not-real-0000',
  lock: Promise.resolve(),
}));
vi.mock('@/lib/env', () => ({
  env: {
    NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
    TELEGRAM_BOT_TOKEN: '123456789:telegram-test-token-not-a-real-secret',
    TELEGRAM_BOT_USERNAME: 'greywiese_test_bot',
    TELEGRAM_WEBHOOK_SECRET: fixture.secret,
  },
}));
vi.mock('@/lib/payload', () => ({ getPayloadClient: vi.fn() }));
vi.mock('@/lib/redis', () => ({ getReadyRedis: async () => ({ eval: async () => 1 }) }));
vi.mock('@/modules/auth/telegram-deeplink', () => ({
  handleTelegramWebhook: vi.fn(async () => ({ ok: true })),
}));
vi.mock('@/modules/auth/sessions', () => ({
  lockAuthUser: async (
    payload: Payload,
    userId: number,
    work: (
      user: User,
      req: PayloadRequest,
      db: { execute: () => Promise<void> },
    ) => Promise<unknown>,
  ) => {
    const previous = fixture.lock;
    let release = () => {};
    fixture.lock = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await work(
        await payload.findByID({ collection: 'users', id: userId }),
        {} as PayloadRequest,
        { execute: async () => {} },
      );
    } finally {
      release();
    }
  },
}));

import { getPayloadClient } from '@/lib/payload';
import { handleTelegramWebhook } from '@/modules/auth/telegram-deeplink';

import {
  createTelegramNotificationLink,
  handleTelegramBotRequest,
  handleTelegramBotUpdate,
  handleUnifiedTelegramWebhook,
  sendTelegramNotification,
} from './telegram';
import { TelegramApiError } from './telegram-api';

import type { TelegramTransport } from './telegram-api';
import type { User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

type Document = Record<string, unknown> & { id: number };
function simulator() {
  const documents: Record<string, Document[]> = {
    users: [
      { id: 1, locale: 'uk', nickname: 'test_one', roles: ['fan'] },
      { id: 2, locale: 'ru', nickname: 'test_two', roles: ['fan'] },
    ],
    telegramLinks: [],
    notificationPrefs: [],
  };
  const matches = (document: Document, where: Record<string, unknown> = {}) =>
    Object.entries(where).every(([key, condition]) => {
      const filter = condition as Record<string, unknown>;
      if ('equals' in filter && document[key] !== filter.equals) return false;
      if ('not_equals' in filter && document[key] === filter.not_equals) return false;
      if ('exists' in filter && Boolean(document[key]) !== filter.exists) return false;
      return true;
    });
  const collectionDocs = (collection: string) => {
    const result = documents[collection];
    if (!result) throw new Error('unknown_fixture_collection');
    return result;
  };
  const payload = {
    find: vi.fn(
      async ({ collection, where }: { collection: string; where?: Record<string, unknown> }) => {
        const docs = collectionDocs(collection).filter((document) => matches(document, where));
        return { docs: structuredClone(docs), totalDocs: docs.length };
      },
    ),
    findByID: vi.fn(async ({ collection, id }: { collection: string; id: number }) => {
      const document = collectionDocs(collection).find((item) => item.id === id);
      if (!document) throw new Error('missing_fixture');
      return structuredClone(document);
    }),
    create: vi.fn(
      async ({ collection, data }: { collection: string; data: Record<string, unknown> }) => {
        const docs = collectionDocs(collection);
        const document = { ...data, id: docs.length + 1 };
        docs.push(document);
        return structuredClone(document);
      },
    ),
    update: vi.fn(
      async ({
        collection,
        id,
        where,
        data,
      }: {
        collection: string;
        id?: number;
        where?: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        const docs = collectionDocs(collection).filter((item) =>
          id ? item.id === id : matches(item, where),
        );
        for (const document of docs) Object.assign(document, data);
        return structuredClone(docs[0]);
      },
    ),
  } as unknown as Payload;
  const transcript: { method: string; data: Record<string, unknown> }[] = [];
  const transport: TelegramTransport = async (method, data) => {
    transcript.push({ method, data });
    return { ok: true };
  };
  return {
    payload,
    documents,
    transcript,
    transport,
    user: documents.users?.[0] as unknown as User,
  };
}
const headers = () => new Headers({ 'x-telegram-bot-api-secret-token': fixture.secret });
const message = (text: string, chat = 701, language = 'ru') => ({
  update_id: 1,
  message: { text, chat: { id: chat }, from: { id: chat, language_code: language } },
});
const callback = (data: string, chat = 701) => ({
  update_id: 2,
  callback_query: { id: 'callback-id', data, from: { id: chat }, message: { chat: { id: chat } } },
});
const tokenFrom = (url: string) => new URL(url).searchParams.get('start') ?? '';

beforeEach(() => {
  fixture.lock = Promise.resolve();
  vi.useFakeTimers({ now: new Date('2026-12-04T10:00:00Z') });
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('Telegram notification webhook simulator', () => {
  it('creates a hashed15-minute link, consumes it once and keeps the recipient locale', async () => {
    const sim = simulator();
    const link = await createTelegramNotificationLink(sim.payload, sim.user);
    expect(link.expiresAt).toBe('2026-12-04T10:15:00.000Z');
    const start = tokenFrom(link.url);
    expect(start).toMatch(/^n_[A-Za-z0-9_-]{43}$/u);
    expect(sim.documents.telegramLinks?.[0]).toMatchObject({
      enabled: false,
      tokenHash: createHash('sha256').update(start.slice(2)).digest('hex'),
    });
    expect(JSON.stringify(sim.documents)).not.toContain(start);
    await Promise.all([
      handleTelegramBotUpdate(sim.payload, message(`/start ${start}`), headers(), sim.transport),
      handleTelegramBotUpdate(sim.payload, message(`/start ${start}`), headers(), sim.transport),
    ]);
    expect(sim.documents.telegramLinks?.[0]).toMatchObject({
      chatId: '701',
      enabled: true,
      tokenHash: null,
      tokenExpiresAt: null,
    });
    expect(sim.documents.users?.[0]).toMatchObject({ telegramId: '701' });
    const bodies = sim.transcript.map((entry) => entry.data.text);
    expect(bodies).toContain(
      'Telegram підключено. Тут надходитимуть лише ті повідомлення, які ти обереш у налаштуваннях.',
    );
    expect(bodies).toContain(
      'Посилання вже використане або термін його дії минув. Створи нове в налаштуваннях профілю.',
    );
  });

  it('rejects expired links and prevents a chat from attaching to another account', async () => {
    const sim = simulator();
    const expired = await createTelegramNotificationLink(sim.payload, sim.user);
    vi.advanceTimersByTime(15 * 60_000);
    await handleTelegramBotUpdate(
      sim.payload,
      message(`/start ${tokenFrom(expired.url)}`),
      headers(),
      sim.transport,
    );
    expect(sim.documents.telegramLinks?.[0]?.enabled).toBe(false);
    const fresh = await createTelegramNotificationLink(sim.payload, sim.user);
    await handleTelegramBotUpdate(
      sim.payload,
      message(`/start ${tokenFrom(fresh.url)}`),
      headers(),
      sim.transport,
    );
    const other = sim.documents.users?.[1] as unknown as User;
    const otherLink = await createTelegramNotificationLink(sim.payload, other);
    await handleTelegramBotUpdate(
      sim.payload,
      message(`/start ${tokenFrom(otherLink.url)}`),
      headers(),
      sim.transport,
    );
    expect(sim.documents.telegramLinks?.[1]?.enabled).toBe(false);
    expect(sim.transcript.at(-1)?.data.text).toContain('іншого профілю');
  });

  it('changes the stored language, toggles categories idempotently and stops delivery', async () => {
    const sim = simulator();
    const link = await createTelegramNotificationLink(sim.payload, sim.user);
    await handleTelegramBotUpdate(
      sim.payload,
      message(`/start ${tokenFrom(link.url)}`),
      headers(),
      sim.transport,
    );
    await handleTelegramBotUpdate(sim.payload, message('/language'), headers(), sim.transport);
    expect(JSON.stringify(sim.transcript.at(-1))).toContain('language:uk');
    await handleTelegramBotUpdate(sim.payload, callback('language:ru'), headers(), sim.transport);
    expect(sim.documents.users?.[0]?.locale).toBe('ru');
    await handleTelegramBotUpdate(sim.payload, message('/settings'), headers(), sim.transport);
    expect(JSON.stringify(sim.transcript.at(-1))).toContain('notify:reply:');
    await handleTelegramBotUpdate(
      sim.payload,
      callback('notify:reply:0'),
      headers(),
      sim.transport,
    );
    await handleTelegramBotUpdate(
      sim.payload,
      callback('notify:reply:0'),
      headers(),
      sim.transport,
    );
    expect(sim.documents.notificationPrefs).toHaveLength(1);
    expect(sim.documents.notificationPrefs?.[0]).toMatchObject({
      user: 1,
      type: 'reply',
      channel: 'telegram',
      enabled: false,
    });
    await handleTelegramBotUpdate(sim.payload, message('/help'), headers(), sim.transport);
    expect(sim.transcript.at(-1)?.data.text).toContain('/stop');
    await handleTelegramBotUpdate(sim.payload, message('/stop'), headers(), sim.transport);
    expect(sim.documents.telegramLinks?.[0]?.enabled).toBe(false);
    expect(sim.transcript.at(-1)?.data.text).toContain('выключены');
  });

  it('ignores group messages, rejects bad secrets and malformed callbacks', async () => {
    const sim = simulator();
    const group = message('/help');
    group.message.chat.id = -100701;
    await handleTelegramBotUpdate(sim.payload, group, headers(), sim.transport);
    expect(sim.transcript).toHaveLength(0);
    await expect(
      handleTelegramBotUpdate(sim.payload, message('/help'), new Headers(), sim.transport),
    ).rejects.toMatchObject({ status: 403 });
    expect(sim.transcript).toHaveLength(0);
    await expect(
      handleTelegramBotUpdate(
        sim.payload,
        { message: { text: '/start' } },
        headers(),
        sim.transport,
      ),
    ).rejects.toMatchObject({ code: 'validation' });
    const denied = await handleTelegramBotRequest(
      new Request('http://localhost:3000/api/webhooks/telegram', {
        method: 'POST',
        body: 'invalid',
      }),
    );
    expect(denied.status).toBe(403);
    expect(getPayloadClient).not.toHaveBeenCalled();
  });

  it('disables the channel when Telegram reports a blocked bot and leaves temporary errors retryable', async () => {
    const sim = simulator();
    const link = await createTelegramNotificationLink(sim.payload, sim.user);
    await handleTelegramBotUpdate(
      sim.payload,
      message(`/start ${tokenFrom(link.url)}`),
      headers(),
      sim.transport,
    );
    const input = {
      userId: 1,
      chatId: '701',
      text: 'fixture',
      action: 'fixture',
      href: 'http://localhost:3000/uk/account/notifications',
    };
    expect(
      await sendTelegramNotification(sim.payload, input, async () => ({
        ok: false,
        error_code: 403,
      })),
    ).toBe('blocked');
    expect(sim.documents.telegramLinks?.[0]?.enabled).toBe(false);
    await expect(
      sendTelegramNotification(sim.payload, input, async () => ({
        ok: false,
        error_code: 429,
        parameters: { retry_after: 60 },
      })),
    ).rejects.toMatchObject({ code: 429, retryAfter: 60 });
    await expect(
      sendTelegramNotification(sim.payload, input, async () => ({ unexpected: true })),
    ).rejects.toBeInstanceOf(TelegramApiError);
  });

  it('routes existing sign-in deep links through the original browser-bound login flow', async () => {
    await handleUnifiedTelegramWebhook(message(`/start ${'a'.repeat(48)}`), headers());
    expect(handleTelegramWebhook).toHaveBeenCalledOnce();
    expect(getPayloadClient).not.toHaveBeenCalled();
    await handleUnifiedTelegramWebhook(callback(`auth:${'b'.repeat(48)}`), headers());
    expect(handleTelegramWebhook).toHaveBeenCalledTimes(2);
  });
});

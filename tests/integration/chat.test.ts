import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getReadyRedis } from '@/lib/redis';
import { setSafetyPreference } from '@/modules/account/safety';
import { chatEvents } from '@/modules/chat/events';
import { handleChatRequest } from '@/modules/chat/http';
import { readChat, unreadChat } from '@/modules/chat/read';
import { chatChannel } from '@/modules/chat/signals';
import { sendChatMessage } from '@/modules/chat/write';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession } from '../helpers/auth-session';
import { acceptFixtureRules } from '../helpers/forum-trust';

import type { Payload } from 'payload';

let payload: Payload;
const ids: number[] = [];
const marker = Date.now() % 1000000000;
async function actor(role: 'fan' | 'artist' | 'moderator') {
  const user = await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context: { skipPasswordBreachCheck: true },
    data: userFactory('ru', marker + ids.length, role),
  });
  ids.push(user.id);
  await acceptFixtureRules(payload, user.id);
  const session = await issueFixtureSession(payload, user, false, new Headers());
  return {
    id: user.id,
    headers: new Headers({
      cookie: session.cookie.split(';')[0] ?? '',
      origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin,
    }),
  };
}
type Actor = Awaited<ReturnType<typeof actor>>;
let artist: Actor;
let fan: Actor;
let mod: Actor;
const entry = (author: number, text: string, replyTo?: number) => ({
  author,
  text,
  replyTo,
  clientKey: crypto.randomUUID(),
  locale: 'ru' as const,
});
beforeAll(async () => {
  payload = await getPayloadClient();
  artist = await actor('artist');
  fan = await actor('fan');
  mod = await actor('moderator');
}, 60000);
afterAll(async () => {
  if (!payload) return;
  try {
    for (const [collection, field] of [
      ['moderationActions', 'moderator'],
      ['reports', 'reporter'],
      ['notifications', 'user'],
      ['chatMessages', 'author'],
      ['authAuditLogs', 'user'],
      ['users', 'id'],
    ] as const) {
      await payload.delete({ collection, overrideAccess: true, where: { [field]: { in: ids } } });
    }
  } finally {
    await payload.destroy();
  }
}, 60000);

describe('chat visibility and transactions', () => {
  it('rejects anonymous sends, cross-origin writes, forged official badges and stale author IDs', async () => {
    const body = entry(fan.id, 'Проверка');
    const send = (headers: Headers, data: object) =>
      handleChatRequest(
        new Request('https://localhost/api/chat', {
          headers,
          method: 'POST',
          body: JSON.stringify(data),
        }),
        'send',
      );
    expect(
      (await send(new Headers({ origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin }), body)).status,
    ).toBe(401);
    expect((await send(new Headers(), body)).status).toBe(403);
    expect((await send(fan.headers, { ...body, isOfficial: true })).status).toBe(400);
    expect((await send(artist.headers, body)).status).toBe(403);
    const slow = await handleChatRequest(
      new Request('https://localhost/api/chat/slow', {
        headers: fan.headers,
        method: 'POST',
        body: JSON.stringify({ active: true }),
      }),
      'slow',
    );
    expect(slow.status).toBe(403);
  });
  it('publishes the very first chat message once, immediately allowing reads, unread counts and replies', async () => {
    const data = entry(fan.id, 'Какой кадр у вас любимый?');
    const [a, b] = await Promise.all([
      sendChatMessage(data, fan.headers),
      sendChatMessage(data, fan.headers),
    ]);
    expect(a).toEqual(b);
    expect(a.pending).toBe(false);
    const visible = (await readChat(new Headers())).entries.filter((item) => item.id === a.id);
    expect(visible).toHaveLength(1);
    expect(visible[0]).toMatchObject({ pending: false, text: data.text });
    expect((await unreadChat(artist.headers, a.id - 1)).count).toBe(1);
    await expect(sendChatMessage({ ...data, text: 'Изменено' }, fan.headers)).rejects.toMatchObject(
      { status: 409 },
    );
    const answer = await sendChatMessage(entry(artist.id, 'Привет', a.id), artist.headers);
    expect(answer.pending).toBe(false);
    expect(
      (await readChat(fan.headers)).entries.find((item) => item.id === answer.id)?.replyTo?.id,
    ).toBe(a.id);
    const stored = await payload.findByID({
      collection: 'chatMessages',
      id: a.id,
      overrideAccess: true,
      depth: 0,
    });
    expect(stored.moderationApprovedAt).toBeFalsy();
  });
  it('respects a moderator restriction and never republishes a withheld message on retry', async () => {
    const restricted = await actor('fan');
    await payload.update({
      collection: 'users',
      id: restricted.id,
      overrideAccess: true,
      data: { shadowBannedAt: new Date().toISOString() },
    });
    const data = entry(restricted.id, 'Подскажите, когда встреча?');
    const sent = await sendChatMessage(data, restricted.headers);
    expect(sent.pending).toBe(true);
    expect(
      (await readChat(restricted.headers)).entries.find((item) => item.id === sent.id)?.pending,
    ).toBe(true);
    expect((await readChat(new Headers())).entries.some((item) => item.id === sent.id)).toBe(false);
    await expect(
      sendChatMessage(entry(artist.id, 'Привет', sent.id), artist.headers),
    ).rejects.toMatchObject({ status: 400 });
    await payload.update({
      collection: 'users',
      id: restricted.id,
      overrideAccess: true,
      data: { shadowBannedAt: null },
    });
    expect(await sendChatMessage(data, restricted.headers)).toEqual(sent);
    expect((await readChat(new Headers())).entries.some((item) => item.id === sent.id)).toBe(false);
  });
  it('rechecks blocked and hidden authors in previews, history and quotes', async () => {
    const first = await sendChatMessage(
      entry(artist.id, 'Сегодня покажу фотографии из архива'),
      artist.headers,
    );
    expect(first.pending).toBe(false);
    const reply = await sendChatMessage(entry(mod.id, 'Цікаво поглянути', first.id), mod.headers);
    const count = () => unreadChat(fan.headers, first.id - 1);
    expect(await count()).toEqual({ count: 2, latest: reply.id, viewer: fan.id });
    expect((await unreadChat(artist.headers, first.id - 1)).count).toBe(1);
    const baseline = await handleChatRequest(
      new Request('https://localhost/api/chat?unread=latest'),
      'list',
    );
    expect(await baseline.json()).toEqual({ count: 0, latest: reply.id, viewer: null });
    const findReply = async () =>
      (await readChat(fan.headers)).entries.find((item) => item.id === reply.id);
    expect((await findReply())?.replyTo).toMatchObject({ id: first.id, isOfficial: true });
    expect((await readChat(new Headers(), reply.id)).entries[0]?.id).toBe(first.id);
    const block = { locale: 'ru', active: true, id: artist.id };
    await setSafetyPreference(fan.headers, block, 'block');
    expect((await count()).count).toBe(1);
    expect((await findReply())?.replyTo).toBeNull();
    await expect(
      sendChatMessage(entry(fan.id, 'Ответ', first.id), fan.headers),
    ).rejects.toMatchObject({ status: 400 });
    await setSafetyPreference(fan.headers, { ...block, active: false }, 'block');
    await payload.update({
      collection: 'chatMessages',
      id: first.id,
      overrideAccess: true,
      data: { status: 'hidden' },
    });
    expect((await findReply())?.replyTo).toBeNull();
    expect((await count()).count).toBe(1);
    expect((await readChat(mod.headers)).entries.some((item) => item.id === first.id)).toBe(false);
  });

  it('coalesces independent Redis wake-ups and closes abandoned streams', async () => {
    const controller = new AbortController();
    const response = chatEvents(
      new Request('https://localhost/api/chat/events', { signal: controller.signal }),
    );
    const reader = response.body?.getReader();
    if (!reader) throw new Error('Missing stream');
    try {
      expect(response.headers.get('content-type')).toBe('text/event-stream');
      expect(new TextDecoder().decode((await reader.read()).value)).toContain('retry:');
      const redis = await getReadyRedis();
      await expect
        .poll(async () => redis.publish(chatChannel, 'wake'), { timeout: 3000 })
        .toBeGreaterThan(0);
      await redis.publish(chatChannel, 'wake');
      expect(new TextDecoder().decode((await reader.read()).value)).toBe('data: changed\n\n');
      controller.abort();
      expect((await reader.read()).done).toBe(true);
    } finally {
      await reader.cancel();
    }
  });

  it('supports moderation, mutes and suspension of a signed-in chat author', async () => {
    const user = await actor('fan');
    const sent = await sendChatMessage(entry(user.id, 'Вечерняя прогулка'), user.headers);
    const resolve = async (action: 'hide' | 'approve' | 'mute24h' | 'ban') => {
      const { handleSafetyPost } = await import('@/modules/safety/http');
      const response = await handleSafetyPost(
        new Request('https://localhost/api/safety/resolve', {
          headers: mod.headers,
          method: 'POST',
          body: JSON.stringify({
            targets: [{ collection: 'chatMessages', id: sent.id }],
            action,
            reason: 'Проверка чата',
            locale: 'ru',
          }),
        }),
        'resolve',
      );
      expect(response.status).toBe(200);
    };
    expect(sent.pending).toBe(false);
    await resolve('hide');
    expect((await readChat(new Headers())).entries.some((item) => item.id === sent.id)).toBe(false);
    await resolve('approve');
    expect((await readChat(new Headers())).entries.some((item) => item.id === sent.id)).toBe(true);
    await resolve('mute24h');
    expect((await readChat(user.headers)).viewer.canPost).toBe(false);
    await expect(sendChatMessage(entry(user.id, 'Привет'), user.headers)).rejects.toMatchObject({
      status: 403,
    });
    await resolve('ban');
    expect((await readChat(new Headers())).entries.some((item) => item.id === sent.id)).toBe(false);
    expect((await readChat(user.headers)).viewer.id).toBeNull();
  });
});

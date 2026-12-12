import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { setSafetyPreference } from '@/modules/account/safety';
import { handleChatRequest } from '@/modules/chat/http';
import { readChat } from '@/modules/chat/read';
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
  it('serializes retries, withholds first posts and denies replies to unreviewed content', async () => {
    const data = entry(fan.id, 'Какой кадр у вас любимый?');
    const [a, b] = await Promise.all([
      sendChatMessage(data, fan.headers),
      sendChatMessage(data, fan.headers),
    ]);
    expect(a).toEqual(b);
    expect(a.pending).toBe(true);
    expect((await readChat(fan.headers)).entries.find((item) => item.id === a.id)?.pending).toBe(
      true,
    );
    expect((await readChat(new Headers())).entries.some((item) => item.id === a.id)).toBe(false);
    await expect(sendChatMessage({ ...data, text: 'Изменено' }, fan.headers)).rejects.toMatchObject(
      { status: 409 },
    );
    await expect(
      sendChatMessage(entry(artist.id, 'Привет', a.id), artist.headers),
    ).rejects.toMatchObject({ status: 400 });
  });
  it('rechecks blocked and hidden authors in previews, history and quotes', async () => {
    const first = await sendChatMessage(
      entry(artist.id, 'Сегодня покажу фотографии из архива'),
      artist.headers,
    );
    expect(first.pending).toBe(false);
    const reply = await sendChatMessage(entry(mod.id, 'Цікаво поглянути', first.id), mod.headers);
    const findReply = async () =>
      (await readChat(fan.headers)).entries.find((item) => item.id === reply.id);
    expect((await findReply())?.replyTo).toMatchObject({ id: first.id, isOfficial: true });
    expect((await readChat(new Headers(), reply.id)).entries[0]?.id).toBe(first.id);
    const block = { locale: 'ru', active: true, id: artist.id };
    await setSafetyPreference(fan.headers, block, 'block');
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
    expect((await readChat(mod.headers)).entries.some((item) => item.id === first.id)).toBe(false);
  });
});

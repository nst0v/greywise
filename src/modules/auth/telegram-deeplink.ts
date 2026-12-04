import 'server-only';

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

import { generateCookie, parseCookies } from 'payload';
import { z } from 'zod';

import { locales, type Locale } from '@/i18n/config';
import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getReadyRedis } from '@/lib/redis';
import { needsSecondFactor } from '@/modules/admin-safety/navigation';
import { beginSecondFactor } from '@/modules/admin-safety/second-factor';

import { authEmailCopy } from './email';
import { AuthError } from './errors';
import { requireUser } from './guards';
import { issueTelegramTicket, providerNext } from './providers';
import { issueSession } from './sessions';

const challengeSchema = z.object({
  binding: z.string(),
  locale: z.enum(locales),
  linkUserId: z.number().optional(),
  telegramId: z.string().optional(),
  username: z.string().optional(),
  confirmed: z.boolean().default(false),
});
const webhookSchema = z.object({
  message: z
    .object({
      text: z.string().optional(),
      chat: z.object({ id: z.number().int() }),
      from: z.object({
        id: z.number().int().positive(),
        username: z.string().optional(),
        language_code: z.string().optional(),
      }),
    })
    .optional(),
  callback_query: z
    .object({
      id: z.string(),
      data: z.string().optional(),
      from: z.object({ id: z.number().int().positive(), username: z.string().optional() }),
    })
    .optional(),
});
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const binderName = (challenge: string) => `telegram-${challenge}`;
function challengeCookie(challenge: string, value: string, maxAge: number) {
  const cookie = generateCookie({
    name: binderName(challenge),
    value,
    httpOnly: true,
    sameSite: 'Lax',
    secure: env.NEXT_PUBLIC_SITE_URL.startsWith('https://'),
    path: '/api/auth',
    maxAge,
    returnCookieAsObject: false,
  });
  if (typeof cookie !== 'string') throw new AuthError('unavailable', 503);
  return cookie;
}

export async function startTelegramChallenge(
  input: { locale: Locale; link: boolean },
  headers: Headers,
) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_BOT_USERNAME)
    throw new AuthError('unavailable', 503);
  const user = input.link ? (await requireUser(headers)).user : undefined;
  const challenge = randomBytes(24).toString('hex');
  const binding = randomBytes(32).toString('hex');
  const redis = await getReadyRedis();
  await redis.set(
    `auth:telegram:challenge:${challenge}`,
    JSON.stringify({
      binding: digest(binding),
      locale: input.locale,
      ...(user ? { linkUserId: user.id } : {}),
      confirmed: false,
    }),
    'EX',
    300,
  );
  return {
    body: {
      ok: true,
      challenge,
      url: `https://t.me/${env.TELEGRAM_BOT_USERNAME}?start=${challenge}`,
    },
    cookie: challengeCookie(challenge, binding, 300),
  };
}

const consumeChallenge = `
local raw = redis.call('GET', KEYS[1])
if not raw then return nil end
local item = cjson.decode(raw)
if item.binding ~= ARGV[1] then return nil end
if not item.confirmed then return 'pending' end
redis.call('DEL', KEYS[1])
return raw
`;
export async function pollTelegramChallenge(
  input: { locale: Locale; challenge: string },
  headers: Headers,
) {
  const binding = parseCookies(headers).get(binderName(input.challenge));
  if (!binding) throw new AuthError('expired');
  const redis = await getReadyRedis();
  const result: unknown = await redis.eval(
    consumeChallenge,
    1,
    `auth:telegram:challenge:${input.challenge}`,
    digest(binding),
  );
  if (result === 'pending') return { body: { ok: true, pending: true } };
  if (typeof result !== 'string') throw new AuthError('expired');
  const challenge = challengeSchema.parse(JSON.parse(result));
  if (!challenge.confirmed || !challenge.telegramId) throw new AuthError('expired');
  if (challenge.linkUserId && (await requireUser(headers)).user.id !== challenge.linkUserId)
    throw new AuthError('forbidden', 403);
  const ticket = await issueTelegramTicket({
    id: challenge.telegramId,
    username: challenge.username,
    locale: challenge.locale,
    linkUserId: challenge.linkUserId,
  });
  const payload = await getPayloadClient();
  const { user } = await payload.auth({
    headers: new Headers({ 'x-telegram-auth-ticket': ticket, DisableAutologin: 'true' }),
  });
  if (!user) throw new AuthError('invalidTelegram', 401);
  const expiredBinder = challengeCookie(input.challenge, '', 0);
  if (challenge.linkUserId)
    return {
      body: { ok: true, next: providerNext(challenge.locale, user, true) },
      cookie: expiredBinder,
    };
  if (needsSecondFactor(user)) {
    const challenge = await beginSecondFactor(payload, user, true);
    return { ...challenge, extraCookies: [expiredBinder] };
  }
  const session = await issueSession(payload, user, true, headers);
  return {
    body: { ok: true, next: providerNext(challenge.locale, user) },
    cookie: session.cookie,
    extraCookies: [expiredBinder],
  };
}

async function callBot(method: string, data: Record<string, unknown>) {
  if (!env.TELEGRAM_BOT_TOKEN) throw new AuthError('unavailable', 503);
  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new AuthError('unavailable', 503);
}
const confirmChallenge = `
local raw = redis.call('GET', KEYS[1])
if not raw then return 0 end
local item = cjson.decode(raw)
if item.telegramId ~= ARGV[1] or item.confirmed then return 0 end
item.confirmed = true
redis.call('SET', KEYS[1], cjson.encode(item), 'KEEPTTL')
return 1
`;
export async function handleTelegramWebhook(input: unknown, headers: Headers) {
  const supplied = headers.get('x-telegram-bot-api-secret-token') ?? '';
  const secret = env.TELEGRAM_WEBHOOK_SECRET;
  if (
    !secret ||
    !timingSafeEqual(
      createHash('sha256').update(supplied).digest(),
      createHash('sha256').update(secret).digest(),
    )
  )
    throw new AuthError('forbidden', 403);
  const update = webhookSchema.safeParse(input);
  if (!update.success) throw new AuthError('validation');
  const redis = await getReadyRedis();
  const message = update.data.message;
  const challenge = message?.text
    ? /^\/start(?:@[A-Za-z0-9_]+)? ([a-f0-9]{48})$/u.exec(message.text)?.[1]
    : undefined;
  if (message && challenge && message.chat.id === message.from.id) {
    const key = `auth:telegram:challenge:${challenge}`;
    const raw: unknown = await redis.eval(
      `
local raw = redis.call('GET', KEYS[1])
if not raw then return nil end
local item = cjson.decode(raw)
if item.confirmed or (item.telegramId and item.telegramId ~= ARGV[1]) then return nil end
item.telegramId = ARGV[1]
if ARGV[2] ~= '' then item.username = ARGV[2] end
local updated = cjson.encode(item)
redis.call('SET', KEYS[1], updated, 'KEEPTTL')
return updated
`,
      1,
      key,
      String(message.from.id),
      message.from.username ?? '',
    );
    if (typeof raw !== 'string') return { ok: true };
    const stored = challengeSchema.parse(JSON.parse(raw));
    const copy = authEmailCopy[stored.locale].telegram;
    await callBot('sendMessage', {
      chat_id: message.chat.id,
      text: copy.body,
      reply_markup: {
        inline_keyboard: [[{ text: copy.action, callback_data: `auth:${challenge}` }]],
      },
    });
  }
  const callback = update.data.callback_query;
  const confirmedChallenge = callback?.data
    ? /^auth:([a-f0-9]{48})$/u.exec(callback.data)?.[1]
    : undefined;
  if (callback && confirmedChallenge) {
    await redis.eval(
      confirmChallenge,
      1,
      `auth:telegram:challenge:${confirmedChallenge}`,
      String(callback.from.id),
    );
    await callBot('answerCallbackQuery', { callback_query_id: callback.id });
  }
  return { ok: true };
}

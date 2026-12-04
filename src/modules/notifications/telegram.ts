import 'server-only';

import { createHash, timingSafeEqual } from 'node:crypto';

import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getReadyRedis } from '@/lib/redis';
import { AuthError } from '@/modules/auth/errors';
import { lockAuthUser } from '@/modules/auth/sessions';
import { handleTelegramWebhook } from '@/modules/auth/telegram-deeplink';
import { communityOptions, notificationTypes } from '@/modules/schema/community-constants';
import { readBoundedBody, RequestBodyError } from '@/modules/security/request-body';

import { defaultPreference } from './model';
import {
  callTelegramApi,
  TelegramApiError,
  disableTelegramChannel,
  sendTelegramNotification,
  telegramTransport,
} from './telegram-api';
import { telegramCopy } from './telegram-copy';
import { activeTelegramUser, consumeLink, linkedUser } from './telegram-link';

import type { TelegramTransport } from './telegram-api';
import type { Locale } from '@/i18n/config';
import type { NamespacedTranslator } from '@/i18n/messages';
import type { User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

export { sendTelegramNotification } from './telegram-api';
export { createTelegramNotificationLink } from './telegram-link';
export type { TelegramTransport } from './telegram-api';

const identitySchema = z.object({
  id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  language_code: z.string().max(40).optional(),
});
const chatSchema = z.object({ id: z.number().int().max(Number.MAX_SAFE_INTEGER) });
const updateSchema = z.object({
  update_id: z.number().int().nonnegative().optional(),
  message: z
    .object({
      text: z.string().max(4096).optional(),
      chat: chatSchema,
      from: identitySchema,
    })
    .optional(),
  callback_query: z
    .object({
      id: z.string().min(1).max(256),
      data: z.string().max(64).optional(),
      from: identitySchema,
      message: z.object({ chat: chatSchema }).optional(),
    })
    .optional(),
});

export function verifyTelegramWebhookSecret(headers: Headers) {
  const secret = env.TELEGRAM_WEBHOOK_SECRET;
  if (
    !secret ||
    !timingSafeEqual(
      createHash('sha256')
        .update(headers.get('x-telegram-bot-api-secret-token') ?? '')
        .digest(),
      createHash('sha256').update(secret).digest(),
    )
  )
    throw new AuthError('forbidden', 403);
}

const botRateScript = `
local count = redis.call('INCR', KEYS[1])
if count == 1 or redis.call('TTL', KEYS[1]) < 0 then redis.call('EXPIRE', KEYS[1], 60) end
return count
`;
async function limitBotCommands(chatId: string) {
  const redis = await getReadyRedis();
  const result: unknown = await redis.eval(
    botRateScript,
    1,
    `notifications:telegram:commands:${chatId}`,
  );
  if (typeof result !== 'number' || result > 30) throw new AuthError('rateLimit', 429);
}

async function settingsKeyboard(payload: Payload, user: User, req?: PayloadRequest) {
  const preferences = await payload.find({
    collection: 'notificationPrefs',
    req,
    overrideAccess: true,
    depth: 0,
    limit: notificationTypes.length,
    where: { user: { equals: user.id }, channel: { equals: 'telegram' } },
  });
  const t: NamespacedTranslator<'telegram'> = telegramCopy(user.locale);
  return communityOptions(notificationTypes).map(({ value, label }) => {
    const pref = preferences.docs.find((item) => item.type === value);
    const enabled =
      pref?.enabled ?? defaultPreference(value as (typeof notificationTypes)[number], 'telegram');
    return [
      {
        text: enabled
          ? t('on', { category: label[user.locale] })
          : t('off', { category: label[user.locale] }),
        callback_data: `notify:${value}:${enabled ? '0' : '1'}`,
      },
    ];
  });
}

async function processTelegramBotUpdate(
  payload: Payload,
  input: unknown,
  headers: Headers,
  transport: TelegramTransport = telegramTransport,
) {
  verifyTelegramWebhookSecret(headers);
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) throw new AuthError('validation');
  const { message, callback_query: callback } = parsed.data;
  const chatId = message?.chat.id ?? callback?.message?.chat.id;
  const from = message?.from ?? callback?.from;
  if (!from || chatId !== from.id) return { ok: true } as const;
  const chat = String(chatId);
  await limitBotCommands(chat);
  const text = message?.text ?? '';
  const token = /^\/start(?:@[A-Za-z0-9_]+)? n_([A-Za-z0-9_-]{43})$/u.exec(text)?.[1];
  const unlinkedLocale: Locale = from.language_code?.startsWith('uk') ? 'uk' : 'ru';
  if (token) {
    const result = await consumeLink(payload, token, chat);
    const locale = result.ok
      ? result.user.locale
      : ((await linkedUser(payload, chat))?.locale ?? unlinkedLocale);
    const t: NamespacedTranslator<'telegram'> = telegramCopy(locale);
    await callTelegramApi(
      'sendMessage',
      {
        chat_id: chat,
        text: result.ok ? t('linked') : result.reason === 'expired' ? t('expired') : t('conflict'),
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: t('profile'),
                url: new URL(
                  `/${locale}/account/notifications`,
                  env.NEXT_PUBLIC_SITE_URL,
                ).toString(),
              },
            ],
          ],
        },
      },
      transport,
    );
    return { ok: true } as const;
  }
  const user = await linkedUser(payload, chat);
  const locale = user?.locale ?? unlinkedLocale;
  const t: NamespacedTranslator<'telegram'> = telegramCopy(locale);
  const command =
    /^\/(start|language|settings|stop|help)(?:@[A-Za-z0-9_]+)?(?:\s+(ru|uk))?\s*$/u.exec(text);
  const language =
    /^language:(ru|uk)$/u.exec(callback?.data ?? '')?.[1] ??
    (command?.[1] === 'language' ? command[2] : undefined);
  if (user && (language === 'ru' || language === 'uk')) {
    await lockAuthUser(payload, user.id, async (fresh, req) => {
      if (!activeTelegramUser(fresh)) throw new AuthError('forbidden', 403);
      await payload.update({
        collection: 'users',
        id: user.id,
        req,
        overrideAccess: true,
        depth: 0,
        data: { locale: language },
      });
    });
    const languageText: NamespacedTranslator<'telegram'> = telegramCopy(language);
    await callTelegramApi(
      'sendMessage',
      { chat_id: chat, text: languageText('languageSaved') },
      transport,
    );
  } else if (command?.[1] === 'language') {
    await callTelegramApi(
      'sendMessage',
      {
        chat_id: chat,
        text: t('language'),
        reply_markup: {
          inline_keyboard: [
            [
              { text: t('ru'), callback_data: 'language:ru' },
              { text: t('uk'), callback_data: 'language:uk' },
            ],
          ],
        },
      },
      transport,
    );
  } else if (user && callback?.data?.startsWith('notify:')) {
    const preference = z
      .object({ type: z.enum(notificationTypes), enabled: z.enum(['0', '1']) })
      .safeParse({ type: callback.data.split(':')[1], enabled: callback.data.split(':')[2] });
    if (preference.success && /^notify:[A-Za-z]+:[01]$/u.test(callback.data))
      await lockAuthUser(payload, user.id, async (fresh, req) => {
        if (!activeTelegramUser(fresh)) throw new AuthError('forbidden', 403);
        const existing = (
          await payload.find({
            collection: 'notificationPrefs',
            req,
            overrideAccess: true,
            depth: 0,
            limit: 1,
            where: {
              user: { equals: user.id },
              channel: { equals: 'telegram' },
              type: { equals: preference.data.type },
            },
          })
        ).docs[0];
        const data = { enabled: preference.data.enabled === '1' };
        if (existing)
          await payload.update({
            collection: 'notificationPrefs',
            id: existing.id,
            req,
            overrideAccess: true,
            depth: 0,
            data,
          });
        else
          await payload.create({
            collection: 'notificationPrefs',
            req,
            overrideAccess: true,
            depth: 0,
            data: { user: user.id, type: preference.data.type, channel: 'telegram', ...data },
          });
      });
    await callTelegramApi(
      'sendMessage',
      {
        chat_id: chat,
        text: t('settings'),
        reply_markup: { inline_keyboard: await settingsKeyboard(payload, user) },
      },
      transport,
    );
  } else if (user && command?.[1] === 'stop') {
    await disableTelegramChannel(payload, user.id);
    await callTelegramApi('sendMessage', { chat_id: chat, text: t('stopped') }, transport);
  } else if (user && command?.[1] === 'settings') {
    await callTelegramApi(
      'sendMessage',
      {
        chat_id: chat,
        text: t('settings'),
        reply_markup: { inline_keyboard: await settingsKeyboard(payload, user) },
      },
      transport,
    );
  } else {
    const body = user ? t('help') : t('linkNeeded');
    if (user)
      await sendTelegramNotification(
        payload,
        {
          userId: user.id,
          chatId: chat,
          text: body,
          action: t('profile'),
          href: new URL(`/${locale}/account/notifications`, env.NEXT_PUBLIC_SITE_URL).toString(),
        },
        transport,
      );
    else await callTelegramApi('sendMessage', { chat_id: chat, text: body }, transport);
  }
  if (callback)
    await callTelegramApi('answerCallbackQuery', { callback_query_id: callback.id }, transport);
  return { ok: true } as const;
}

export async function handleTelegramBotUpdate(
  payload: Payload,
  input: unknown,
  headers: Headers,
  transport: TelegramTransport = telegramTransport,
) {
  try {
    return await processTelegramBotUpdate(payload, input, headers, transport);
  } catch (error) {
    if (!(error instanceof TelegramApiError) || error.code !== 403) throw error;
    const parsed = updateSchema.safeParse(input);
    const chat = parsed.success
      ? (parsed.data.message?.from.id ?? parsed.data.callback_query?.from.id)
      : undefined;
    if (chat) {
      const user = await linkedUser(payload, String(chat));
      if (user) await disableTelegramChannel(payload, user.id);
    }
    return { ok: true } as const;
  }
}

export async function handleUnifiedTelegramWebhook(input: unknown, headers: Headers) {
  verifyTelegramWebhookSecret(headers);
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) throw new AuthError('validation');
  if (
    /^\/start(?:@[A-Za-z0-9_]+)? [a-f0-9]{48}$/u.test(parsed.data.message?.text ?? '') ||
    /^auth:[a-f0-9]{48}$/u.test(parsed.data.callback_query?.data ?? '')
  )
    return handleTelegramWebhook(input, headers);
  return handleTelegramBotUpdate(await getPayloadClient(), input, headers);
}

export async function handleTelegramBotRequest(request: Request) {
  try {
    verifyTelegramWebhookSecret(request.headers);
    const input: unknown = JSON.parse(
      Buffer.from(await readBoundedBody(request, 16384)).toString('utf8'),
    );
    const result = await handleUnifiedTelegramWebhook(input, request.headers);
    return Response.json(result, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    const status =
      error instanceof AuthError
        ? error.status
        : error instanceof RequestBodyError
          ? error.status
          : error instanceof SyntaxError
            ? 400
            : 503;
    return Response.json({ ok: false }, { status, headers: { 'cache-control': 'no-store' } });
  }
}

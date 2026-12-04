import 'server-only';

import { z } from 'zod';

import { env } from '@/lib/env';

import type { Payload, PayloadRequest } from 'payload';

export type TelegramTransport = (
  method: 'sendMessage' | 'answerCallbackQuery',
  data: Record<string, unknown>,
) => Promise<unknown>;

const resultSchema = z.object({
  ok: z.boolean(),
  error_code: z.number().optional(),
  parameters: z.object({ retry_after: z.number().optional() }).optional(),
});
export class TelegramApiError extends Error {
  constructor(
    public readonly code: number,
    public readonly retryAfter?: number,
  ) {
    super('telegram_delivery_failed');
  }
}

export const telegramTransport: TelegramTransport = async (method, data) => {
  if (!env.TELEGRAM_BOT_TOKEN) throw new TelegramApiError(503);
  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(5_000),
  });
  if (response.status === 403) throw new TelegramApiError(403);
  const result: unknown = await response.json();
  if (!response.ok) {
    const parsed = resultSchema.safeParse(result);
    throw new TelegramApiError(
      response.status,
      parsed.success ? parsed.data.parameters?.retry_after : undefined,
    );
  }
  return result;
};

export async function callTelegramApi(
  method: Parameters<TelegramTransport>[0],
  data: Record<string, unknown>,
  transport = telegramTransport,
) {
  const parsed = resultSchema.safeParse(await transport(method, data));
  if (!parsed.success) throw new TelegramApiError(502);
  if (!parsed.data.ok)
    throw new TelegramApiError(parsed.data.error_code ?? 502, parsed.data.parameters?.retry_after);
}

export async function disableTelegramChannel(
  payload: Payload,
  userId: number,
  req?: PayloadRequest,
) {
  await payload.update({
    collection: 'telegramLinks',
    overrideAccess: true,
    req,
    where: { user: { equals: userId } },
    data: { enabled: false },
    depth: 0,
  });
}

export async function sendTelegramNotification(
  payload: Payload,
  input: {
    userId: number;
    chatId: string;
    text: string;
    action: string;
    href: string;
    req?: PayloadRequest;
  },
  transport = telegramTransport,
): Promise<'sent' | 'blocked'> {
  try {
    await callTelegramApi(
      'sendMessage',
      {
        chat_id: input.chatId,
        text: input.text.slice(0, 4096),
        reply_markup: { inline_keyboard: [[{ text: input.action, url: input.href }]] },
      },
      transport,
    );
    return 'sent';
  } catch (error) {
    if (!(error instanceof TelegramApiError) || error.code !== 403) throw error;
    await disableTelegramChannel(payload, input.userId, input.req);
    return 'blocked';
  }
}

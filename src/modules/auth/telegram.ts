import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

import { z } from 'zod';

import { AuthError } from './errors';

export const telegramPayloadSchema = z
  .object({
    id: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    auth_date: z.coerce.number().int().nonnegative(),
    first_name: z.string().max(256).optional(),
    last_name: z.string().max(256).optional(),
    username: z.string().max(32).optional(),
    photo_url: z.url().max(2048).optional(),
    hash: z.string().regex(/^[a-f0-9]{64}$/iu),
  })
  .strict();

export type TelegramIdentity = z.infer<typeof telegramPayloadSchema>;
export type ReplayStore = {
  set: (
    key: string,
    value: string,
    expiry: 'EX',
    seconds: number,
    mode: 'NX',
  ) => Promise<string | null>;
};

export async function verifyTelegramLogin(
  input: unknown,
  botToken: string,
  store: ReplayStore,
  now = Date.now(),
): Promise<TelegramIdentity> {
  const parsed = telegramPayloadSchema.safeParse(input);
  if (!parsed.success) throw new AuthError('invalidTelegram', 401);
  const data = parsed.data;
  const age = Math.floor(now / 1000) - data.auth_date;
  if (age < 0 || age > 300) throw new AuthError('invalidTelegram', 401);
  const checkString = Object.entries(data)
    .filter(([key, value]) => key !== 'hash' && value !== undefined)
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${String(value)}`)
    .join('\n');
  const secret = createHash('sha256').update(botToken).digest();
  const expected = createHmac('sha256', secret).update(checkString).digest();
  if (!timingSafeEqual(expected, Buffer.from(data.hash, 'hex')))
    throw new AuthError('invalidTelegram', 401);
  const accepted = await store.set(
    `auth:telegram:used:${data.hash.toLowerCase()}`,
    '1',
    'EX',
    600,
    'NX',
  );
  if (accepted !== 'OK') throw new AuthError('invalidTelegram', 401);
  return data;
}

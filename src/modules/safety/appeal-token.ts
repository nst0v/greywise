import { createHmac, timingSafeEqual } from 'node:crypto';

import { z } from 'zod';

const tokenPayload = z
  .object({
    actionId: z.number().int().positive(),
    userId: z.number().int().positive(),
    expires: z.number().int().positive(),
  })
  .strict();
const signature = (payload: string, secret: string) =>
  createHmac('sha256', secret).update(`safety-appeal:${payload}`).digest();
export function signAppealToken(
  actionId: number,
  userId: number,
  secret: string,
  hours: number,
  now = Date.now(),
) {
  const payload = Buffer.from(
    JSON.stringify(tokenPayload.parse({ actionId, userId, expires: now + hours * 3600000 })),
  ).toString('base64url');
  return `${payload}.${signature(payload, secret).toString('base64url')}`;
}
export function verifyAppealToken(token: string, secret: string, hours: number, now = Date.now()) {
  if (token.length > 1024) return null;
  const [payload, hash, ...rest] = token.split('.');
  if (!payload || !hash || rest.length) return null;
  const received = Buffer.from(hash, 'base64url');
  const expected = signature(payload, secret);
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;
  try {
    const parsed = tokenPayload.safeParse(
      JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')),
    );
    return parsed.success &&
      parsed.data.expires > now &&
      parsed.data.expires <= now + hours * 3600000
      ? parsed.data
      : null;
  } catch {
    return null;
  }
}

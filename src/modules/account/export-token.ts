import { createHmac, timingSafeEqual } from 'node:crypto';

import { z } from 'zod';

const tokenPayloadSchema = z
  .object({
    key: z.string().regex(/^exports\/\d+\/[a-f0-9-]+\.zip$/u),
    userId: z.number().int().positive(),
    expires: z.number().int().positive(),
  })
  .strict();
const signature = (payload: string, secret: string) =>
  createHmac('sha256', secret).update(`account-export:${payload}`).digest();
export function signExportLink(key: string, userId: number, secret: string, now = Date.now()) {
  const payload = Buffer.from(
    JSON.stringify(tokenPayloadSchema.parse({ key, userId, expires: now + 24 * 60 * 60 * 1000 })),
  ).toString('base64url');
  return `${payload}.${signature(payload, secret).toString('base64url')}`;
}
export function verifyExportLink(token: string, secret: string, now = Date.now()) {
  if (token.length > 1024) return null;
  const [payload, hash, ...rest] = token.split('.');
  if (!payload || !hash || rest.length) return null;
  const received = Buffer.from(hash, 'base64url'),
    expected = signature(payload, secret);
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;
  try {
    const parsed = tokenPayloadSchema.safeParse(
      JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')),
    );
    return parsed.success &&
      parsed.data.expires > now &&
      parsed.data.expires <= now + 86400000 &&
      parsed.data.key.startsWith(`exports/${parsed.data.userId}/`)
      ? parsed.data
      : null;
  } catch {
    return null;
  }
}

import 'server-only';

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { env } from '@/lib/env';

import type { ShopInterest } from '@/payload-types';
import type { Payload } from 'payload';

const scope = 'shop-interest';
const keyHash = (key: string) => createHash('sha256').update(key).digest('hex');
const tokenSchema = z
  .object({
    scope: z.literal(scope),
    id: z.number().int().positive(),
    keyHash: z.string().regex(/^[a-f0-9]{64}$/u),
    locale: z.enum(['ru', 'uk']),
    expires: z.number().int().positive(),
  })
  .strict();

export function signInterestUnsubscribeToken(
  interest: Pick<ShopInterest, 'id' | 'key' | 'locale'>,
  now = new Date(),
  secret = env.PAYLOAD_SECRET,
) {
  const encoded = Buffer.from(
    JSON.stringify({
      scope,
      id: interest.id,
      keyHash: keyHash(interest.key),
      locale: interest.locale,
      expires: now.getTime() + 180 * 24 * 60 * 60_000,
    }),
  ).toString('base64url');
  return `${encoded}.${createHmac('sha256', secret).update(encoded).digest('base64url')}`;
}

export function verifyInterestUnsubscribeToken(
  token: string,
  now = new Date(),
  secret = env.PAYLOAD_SECRET,
) {
  if (token.length > 2000) return null;
  const [encoded, signature, extra] = token.split('.');
  if (!encoded || !signature || extra !== undefined) return null;
  const expected = createHmac('sha256', secret).update(encoded).digest();
  const supplied = Buffer.from(signature, 'base64url');
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
  try {
    const parsed = tokenSchema.safeParse(
      JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')),
    );
    return parsed.success && parsed.data.expires > now.getTime() ? parsed.data : null;
  } catch {
    return null;
  }
}

export function interestUnsubscribeUrl(interest: Pick<ShopInterest, 'id' | 'key' | 'locale'>) {
  const url = new URL('/api/notifications/interest-unsubscribe', env.NEXT_PUBLIC_SITE_URL);
  url.searchParams.set('token', signInterestUnsubscribeToken(interest));
  return url.toString();
}

export async function unsubscribeShopInterest(payload: Payload, token: string) {
  const parsed = verifyInterestUnsubscribeToken(token);
  if (!parsed) return null;
  const interest = (
    await payload.find({
      collection: 'shopInterests',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { id: { equals: parsed.id }, user: { exists: false } },
      select: { key: true },
    })
  ).docs[0];
  if (!interest) return parsed.locale;
  if (keyHash(interest.key) !== parsed.keyHash) return null;
  // Match the opt-in again atomically so a moved or replaced record stays subscribed.
  await payload.db.drizzle.execute(sql`DELETE FROM shop_interests
    WHERE id=${parsed.id} AND key=${interest.key} AND user_id IS NULL`);
  return parsed.locale;
}

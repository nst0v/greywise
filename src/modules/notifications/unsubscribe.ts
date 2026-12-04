import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';

import { z } from 'zod';

import { env } from '@/lib/env';
import { notificationTypes } from '@/modules/schema/community-constants';

import { notificationCopy } from './copy';

import type { NotificationType } from './model';
import type { Locale } from '@/i18n/config';
import type { Payload } from 'payload';

const tokenSchema = z.object({
  userId: z.number().int().positive(),
  type: z.enum(notificationTypes),
  locale: z.enum(['ru', 'uk']),
  expires: z.number().int().positive(),
});
export function signUnsubscribeToken(
  userId: number,
  type: NotificationType,
  locale: Locale,
  now = new Date(),
  secret = env.PAYLOAD_SECRET,
): string {
  const encoded = Buffer.from(
    JSON.stringify({ userId, type, locale, expires: now.getTime() + 180 * 24 * 60 * 60_000 }),
  ).toString('base64url');
  return `${encoded}.${createHmac('sha256', secret).update(encoded).digest('base64url')}`;
}
export function verifyUnsubscribeToken(
  token: string,
  now = new Date(),
  secret = env.PAYLOAD_SECRET,
) {
  if (token.length > 2000) return null;
  const [encoded, signature] = token.split('.');
  if (!encoded || !signature || token.split('.').length !== 2) return null;
  const expected = createHmac('sha256', secret).update(encoded).digest();
  const provided = Buffer.from(signature, 'base64url');
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) return null;
  try {
    const parsed = tokenSchema.safeParse(
      JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')),
    );
    return parsed.success && parsed.data.expires > now.getTime() ? parsed.data : null;
  } catch {
    return null;
  }
}
export function unsubscribeUrl(userId: number, type: NotificationType, locale: Locale) {
  const url = new URL('/api/notifications/unsubscribe', env.NEXT_PUBLIC_SITE_URL);
  url.searchParams.set('token', signUnsubscribeToken(userId, type, locale));
  return url.toString();
}
export async function unsubscribeEmail(payload: Payload, token: string) {
  const parsed = verifyUnsubscribeToken(token);
  if (!parsed) return null;
  const result = await payload.db.drizzle.execute(
    // The unique matrix key makes replay and simultaneous one-click requests harmless.
    (await import('@payloadcms/db-postgres'))
      .sql`INSERT INTO notification_prefs (user_id,type,channel,enabled,created_at,updated_at)
      SELECT ${parsed.userId}, ${parsed.type}::enum_notification_prefs_type, 'email', false, now(), now()
      FROM users WHERE id=${parsed.userId} AND deleted_at IS NULL AND anonymized_at IS NULL
      ON CONFLICT (user_id,channel,type) DO UPDATE SET enabled=false,updated_at=now() RETURNING id`,
  );
  return result.rows.length ? parsed.locale : null;
}
export function unsubscribePage(
  locale: Locale,
  message: 'confirm' | 'done' | 'invalid',
  action?: string,
) {
  const copy = notificationCopy[locale];
  const text =
    message === 'confirm'
      ? copy.unsubscribeTitle
      : message === 'done'
        ? copy.unsubscribeDone
        : copy.unsubscribeInvalid;
  const escapedAction = action?.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  return `<!doctype html><html lang="${locale}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${text}</title><body><main><h1>${text}</h1>${escapedAction ? `<form method="post" action="${escapedAction}"><button type="submit" style="min-height:44px">${copy.unsubscribe}</button></form>` : ''}</main></body></html>`;
}

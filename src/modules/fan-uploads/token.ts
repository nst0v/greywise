import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';

import { env } from '@/lib/env';

export const mediaVariants = [
  'original',
  'poster',
  '320',
  '800',
  '1600',
  '320-avif',
  '800-avif',
  '1600-avif',
  'video',
] as const;
export type MediaVariant = (typeof mediaVariants)[number];
function signature(id: number, variant: string, expires: number) {
  return createHmac('sha256', env.PAYLOAD_SECRET)
    .update(`fan-media:${id}:${variant}:${expires}`)
    .digest('base64url');
}
export function fanMediaUrl(id: number, variant: MediaVariant, now = Date.now()) {
  const expires = Math.floor(now / 1000) + 600;
  return `/api/fans/media/${id}?variant=${variant}&expires=${expires}&signature=${signature(id, variant, expires)}`;
}
export function validFanMediaUrl(id: number, variant: string, url: URL, now = Date.now()) {
  const expires = Number(url.searchParams.get('expires'));
  const supplied = url.searchParams.get('signature') ?? '';
  return (
    Number.isSafeInteger(expires) &&
    expires > Math.floor(now / 1000) &&
    expires <= Math.floor(now / 1000) + 600 &&
    /^[\w-]{43}$/u.test(supplied) &&
    timingSafeEqual(Buffer.from(supplied), Buffer.from(signature(id, variant, expires)))
  );
}

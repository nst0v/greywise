import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';

import { env } from '@/lib/env';

function signature(id: number, expires: number): string {
  return createHmac('sha256', env.PAYLOAD_SECRET)
    .update(`forum-image:${id}:${expires}`)
    .digest('base64url');
}
export function forumImageUrl(id: number, now = Date.now()): string {
  const expires = Math.floor(now / 1000) + 600;
  return `/api/forum/image/${id}?expires=${expires}&signature=${signature(id, expires)}`;
}
export function validForumImageUrl(id: number, url: URL, now = Date.now()): boolean {
  const expires = Number(url.searchParams.get('expires'));
  const supplied = url.searchParams.get('signature') ?? '';
  if (
    !Number.isSafeInteger(expires) ||
    expires <= Math.floor(now / 1000) ||
    expires > Math.floor(now / 1000) + 600 ||
    !/^[\w-]{43}$/u.test(supplied)
  )
    return false;
  return timingSafeEqual(Buffer.from(supplied), Buffer.from(signature(id, expires)));
}

import { randomBytes } from 'node:crypto';

import { env } from '@/lib/env';

export const cartCookieName = 'greywiese-cart';
export function readCartToken(headers: Headers): string | undefined {
  const value = headers
    .get('cookie')
    ?.split(';')
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${cartCookieName}=`))
    ?.slice(cartCookieName.length + 1);
  return value && /^[A-Za-z0-9_-]{43}$/u.test(value) ? value : undefined;
}
export function newCartToken(): string {
  return randomBytes(32).toString('base64url');
}
export function cartCookie(token: string): string {
  return `${cartCookieName}=${token}; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax${new URL(env.NEXT_PUBLIC_SITE_URL).protocol === 'https:' ? '; Secure' : ''}`;
}

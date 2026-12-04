import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';

import { env } from '@/lib/env';

function signature(value: string) {
  return createHmac('sha256', env.PAYLOAD_SECRET).update(`ad-lead:${value}`).digest('hex');
}
export function leadFormToken(now = Date.now()) {
  const value = String(now);
  return `${value}.${signature(value)}`;
}
export function validLeadToken(token: string, now = Date.now()) {
  const [stamp, mac] = token.split('.');
  if (!stamp || !mac || !/^\d{13}$/u.test(stamp) || !/^[a-f0-9]{64}$/u.test(mac)) return false;
  const elapsed = now - Number(stamp);
  return (
    elapsed >= 2000 &&
    elapsed <= 7_200_000 &&
    timingSafeEqual(Buffer.from(mac, 'hex'), Buffer.from(signature(stamp), 'hex'))
  );
}

import 'server-only';

import { createHash } from 'node:crypto';
import { isIP } from 'node:net';

import { z } from 'zod';

const counterResultSchema = z.tuple([z.number().int().positive(), z.number().int().nonnegative()]);

export type RateLimitResult = { allowed: true } | { allowed: false; retryAfterSeconds: number };

export const writeLimit = { requests: 30, windowMs: 60_000 } as const;

export function getRateLimitKey(headers: Headers, trustProxyHeaders: boolean): string {
  const forwarded = trustProxyHeaders
    ? headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    : undefined;
  const identifier = forwarded && isIP(forwarded) ? forwarded : 'direct';
  const digest = createHash('sha256').update(identifier).digest('hex');
  return `rate-limit:write:${digest}`;
}

export function interpretCounter(raw: unknown): RateLimitResult {
  const [count, ttlMs] = counterResultSchema.parse(raw);
  return count <= writeLimit.requests
    ? { allowed: true }
    : { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil(ttlMs / 1_000)) };
}

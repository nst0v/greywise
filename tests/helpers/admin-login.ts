import { readFile, writeFile } from 'node:fs/promises';

import { expect } from '@playwright/test';
import { z } from 'zod';

import { env } from '@/lib/env';
import { totpCode } from '@/modules/admin-safety/totp';

import type { APIRequestContext } from '@playwright/test';

const verification = new URL(env.DATABASE_URI).pathname === '/greywiese_demo_verify';
export const adminCredentialsFile = new URL(
  verification
    ? '../../.local/admin-credentials-greywiese_demo_verify.json'
    : '../../.local/admin-credentials.json',
  import.meta.url,
);
const secretsFile = new URL(
  verification
    ? '../../.local/admin-totp-greywiese_demo_verify.json'
    : '../../.local/admin-totp.json',
  import.meta.url,
);
const savedSchema = z.record(z.string(), z.object({ secret: z.string(), lastCounter: z.number() }));
export async function loginAdminRequest(
  request: APIRequestContext,
  credentials: { email: string; password: string },
) {
  if (
    env.NODE_ENV === 'production' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(new URL(env.NEXT_PUBLIC_SITE_URL).hostname)
  )
    throw new Error('Admin login fixtures require a local preview.');
  const headers = { origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin };
  const login = await request.post('/api/users/login', { data: credentials, headers });
  expect(login.ok()).toBe(true);
  const result = z
    .object({
      secondFactorRequired: z.boolean().optional(),
      user: z.object({ id: z.number(), locale: z.enum(['ru', 'uk']) }).optional(),
    })
    .parse(await login.json());
  if (result.user && !result.secondFactorRequired) return result.user;
  expect(result.secondFactorRequired).toBe(true);
  const detailsResponse = await request.get('/api/admin-security/challenge');
  expect(detailsResponse.ok()).toBe(true);
  const details = z
    .object({ secret: z.string().nullable(), enrollment: z.boolean() })
    .parse(await detailsResponse.json());
  let saved: z.infer<typeof savedSchema>;
  try {
    saved = savedSchema.parse(JSON.parse(await readFile(secretsFile, 'utf8')));
  } catch {
    saved = {};
  }
  const account = details.secret
    ? { secret: details.secret, lastCounter: -1 }
    : saved[credentials.email];
  if (!account)
    throw new Error(
      'Local staff account already has TOTP. Add its authenticator key to .local/admin-totp.json or use a fresh synthetic staff account.',
    );
  saved[credentials.email] = account;
  await writeFile(secretsFile, JSON.stringify(saved), { mode: 0o600 });
  let counter = Math.max(Math.floor(Date.now() / 30_000), account.lastCounter + 1);
  const wait = counter * 30_000 - Date.now() - 30_000;
  if (wait >= 0) await new Promise((resolve) => setTimeout(resolve, wait + 100));
  counter = Math.max(Math.floor(Date.now() / 30_000), account.lastCounter + 1);
  const verified = await request.post('/api/admin-security/verify', {
    headers,
    data: { code: totpCode(account.secret, counter) },
  });
  expect(verified.ok()).toBe(true);
  saved[credentials.email] = { secret: account.secret, lastCounter: counter };
  await writeFile(secretsFile, JSON.stringify(saved), { mode: 0o600 });
  const current = await request.get('/api/users/me');
  expect(current.ok()).toBe(true);
  return z
    .object({ user: z.object({ id: z.number(), locale: z.enum(['ru', 'uk']) }) })
    .parse(await current.json()).user;
}

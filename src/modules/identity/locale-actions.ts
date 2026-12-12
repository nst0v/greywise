'use server';

import { cookies, headers } from 'next/headers';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { checkWriteRateLimit } from '@/lib/rate-limit';

import { validLocaleOrigin } from './locale-origin';
import { preferenceSchema, saveUserPreferences } from './preferences';

type PreferenceResult =
  { ok: true } | { ok: false; error: 'validation' | 'unavailable' | 'rateLimit' };

export async function setLocalePreference(locale: unknown): Promise<PreferenceResult> {
  const parsed = preferenceSchema.safeParse({ locale });
  if (!parsed.success) return { ok: false, error: 'validation' };
  try {
    const requestHeaders = await headers();
    if (!validLocaleOrigin(requestHeaders, env.NEXT_PUBLIC_SITE_URL)) {
      return { ok: false, error: 'validation' };
    }
    const rateLimit = await checkWriteRateLimit(requestHeaders);
    if (!rateLimit.allowed) return { ok: false, error: 'rateLimit' };
    const payload = await getPayloadClient();
    const { user } = await payload.auth({ headers: requestHeaders });
    if (user) await saveUserPreferences(user, parsed.data);
    const cookieStore = await cookies();
    const options = {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure: env.NEXT_PUBLIC_SITE_URL.startsWith('https://'),
      path: '/',
      maxAge: 365 * 24 * 60 * 60,
    };
    cookieStore.set('NEXT_LOCALE', parsed.data.locale, options);
    cookieStore.set('payload-lng', parsed.data.locale, options);
    return { ok: true };
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

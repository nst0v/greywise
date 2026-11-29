'use server';

import { headers } from 'next/headers';
import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { hasStaffRole } from '@/modules/identity/policies';

import { copyMissingRussianFields } from './copy';

const copyInput = z.object({
  collection: z.enum(['pages', 'media']),
  id: z.coerce.number().int().positive(),
});
export type CopyResult =
  | { ok: true; copied: boolean }
  | { ok: false; error: 'unavailable' | 'forbidden' | 'validation' | 'missing' };

export async function copyRuToUkAction(input: unknown): Promise<CopyResult> {
  const parsed = copyInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'validation' };
  try {
    const requestHeaders = await headers();
    const origin = requestHeaders.get('origin');
    if (origin && origin !== new URL(env.NEXT_PUBLIC_SITE_URL).origin)
      return { ok: false, error: 'validation' };
    const limit = await checkWriteRateLimit(requestHeaders);
    if (!limit.allowed) return { ok: false, error: 'unavailable' };
    const payload = await getPayloadClient();
    const { user } = await payload.auth({ headers: requestHeaders });
    if (!user || !hasStaffRole(user)) return { ok: false, error: 'forbidden' };
    return await copyMissingRussianFields(payload, user, parsed.data);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

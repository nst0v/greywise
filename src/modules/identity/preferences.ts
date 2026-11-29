import 'server-only';

import { z } from 'zod';

import { currencies, locales } from '@/i18n/config';
import { getPayloadClient } from '@/lib/payload';

import type { User } from '@/payload-types';

export const preferenceSchema = z.object({
  locale: z.enum(locales),
  currency: z.enum(currencies).optional(),
});

export async function saveUserPreferences(user: User, input: z.infer<typeof preferenceSchema>) {
  const payload = await getPayloadClient();
  return payload.update({
    collection: 'users',
    id: user.id,
    user,
    overrideAccess: false,
    data: preferenceSchema.parse(input),
    depth: 0,
  });
}

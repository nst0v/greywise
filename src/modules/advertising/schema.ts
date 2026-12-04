import { z } from 'zod';

import { locales } from '@/i18n/config';

export const adLeadSchema = z.object({
  locale: z.enum(locales),
  company: z.string().trim().min(1).max(200),
  contactName: z.string().trim().min(1).max(200),
  email: z
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
  message: z.string().trim().min(10).max(5000),
  website: z.literal(''),
  token: z.string().max(200),
});

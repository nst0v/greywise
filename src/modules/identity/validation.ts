import { z } from 'zod';

import { currencies, locales } from '@/i18n/config';

import { staffRoles } from './policies';

export const staffWriteSchema = z
  .object({
    email: z.email().optional(),
    locale: z.enum(locales).optional(),
    currency: z.enum(currencies).nullish(),
    roles: z.array(z.enum(staffRoles)).min(1).optional(),
    password: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(12).optional(),
    ),
  })
  .passthrough();

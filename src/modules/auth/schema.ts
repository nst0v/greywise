import { z } from 'zod';

import { locales } from '@/i18n/config';
import { genderSchema } from '@/modules/account/personal-data';

import {
  emailSchema as email,
  passwordSchema,
  registrationCodeSchema,
  registrationFields,
} from './registration-schema';
import { telegramPayloadSchema } from './telegram';

const locale = z.enum(locales).default('ru');
const registration = registrationFields
  .safeExtend({
    locale,
    gender: genderSchema.default('unspecified'),
    consentPdVersion: z.string().min(1).max(80),
    consentRulesVersion: z.string().min(1).max(80),
  })
  .strict();
export type Registration = z.infer<typeof registration>;

export const authSchemas = {
  register: registration,
  'confirm-registration': registration.safeExtend({ code: registrationCodeSchema }),
  'connect-email': z.object({ locale, email, password: passwordSchema }).strict(),
  login: z
    .object({
      locale,
      email,
      password: z.string().min(1).max(128),
      remember: z.boolean().default(false),
    })
    .strict(),
  forgot: z.object({ locale, email }).strict(),
  reset: z
    .object({ locale, token: z.string().min(16).max(1024), password: passwordSchema })
    .strict(),
  verify: z.object({ locale, token: z.string().min(16).max(1024) }).strict(),
  logout: z.object({ locale }).strict(),
  telegram: z
    .object({ locale, telegram: telegramPayloadSchema, link: z.boolean().default(false) })
    .strict(),
  'telegram-start': z.object({ locale, link: z.boolean().default(false) }).strict(),
  'telegram-poll': z.object({ locale, challenge: z.string().regex(/^[a-f0-9]{48}$/u) }).strict(),
} as const;
export type AuthAction = keyof typeof authSchemas;

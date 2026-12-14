import { z } from 'zod';

import { locales } from '@/i18n/config';

import { passwordSchema } from './password';
import { telegramPayloadSchema } from './telegram';

const locale = z.enum(locales).default('ru');
const email = z
  .email()
  .max(254)
  .transform((value) => value.trim().toLowerCase());
const registration = z.object({ locale, email, password: passwordSchema }).strict();
export const authSchemas = {
  register: registration,
  'confirm-registration': registration.extend({ code: z.string().regex(/^[0-9]{6}$/u) }),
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

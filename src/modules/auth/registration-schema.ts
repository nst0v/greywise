import { z } from 'zod';

import { birthDateSchema, instagramSchema } from '@/modules/account/personal-data';
import { nicknameSchema } from '@/modules/account/policies';

export const emailSchema = z
  .email()
  .max(254)
  .transform((value) => value.trim().toLowerCase());
export const passwordSchema = z.string().min(10).max(128);
export const registrationCodeSchema = z.string().regex(/^[0-9]{6}$/u);

const passwords = z.object({ password: z.string(), passwordConfirm: z.string() });

// Keep this subset usable in the browser, without the server's password breach lookup.
export const registrationFields = z
  .object({
    email: emailSchema,
    nickname: nicknameSchema,
    birthDate: birthDateSchema,
    instagram: instagramSchema.default(''),
    password: passwordSchema,
    passwordConfirm: z.string().min(1).max(128),
    consentPd: z.literal(true),
    consentRules: z.literal(true),
  })
  .refine((data) => data.password === data.passwordConfirm, {
    path: ['passwordConfirm'],
    // Unchecked consent boxes must not suppress the password mismatch.
    when: ({ value }) => passwords.safeParse(value).success,
  });

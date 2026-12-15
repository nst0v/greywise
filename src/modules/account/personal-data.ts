import { z } from 'zod';

import { portal } from '@/config/portal';

// These are calendar dates. Converting a birthday to a timestamp could move it
// to the previous day in the viewer's time zone.
export function hasReachedAge(birthDate: string, minimum: number, today = new Date()) {
  const cutoff = String(today.getUTCFullYear() - minimum) + today.toISOString().slice(4, 10);
  return birthDate <= cutoff;
}

export const earliestBirthYear = 1900;
export const birthDateSchema = z.iso
  .date()
  .refine(
    (value) => value >= `${earliestBirthYear}-01-01` && hasReachedAge(value, 0),
    'invalidBirthDate',
  )
  .refine((value) => hasReachedAge(value, portal.minAge), 'tooYoung');
export const genderSchema = z.enum(['unspecified', 'male', 'female']);

export const storedInstagramSchema = z
  .string()
  .regex(/^(?!\.)(?!.*\.\.)[a-zA-Z0-9._]{1,30}(?<!\.)$/u);
export const storedTelegramHandleSchema = z
  .string()
  .regex(/^[A-Za-z][A-Za-z0-9_]{3,30}[A-Za-z0-9]$/u);

function handleInput(schema: z.ZodString) {
  return z
    .string()
    .trim()
    .transform((value) => value.replace(/^@(?=.)/u, ''))
    .pipe(schema.or(z.literal('')))
    .transform((value) => value.toLowerCase());
}

export const instagramSchema = handleInput(storedInstagramSchema);
export const telegramHandleSchema = handleInput(storedTelegramHandleSchema);

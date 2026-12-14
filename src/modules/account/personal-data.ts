import { z } from 'zod';

import { portal } from '@/config/portal';

// These are calendar dates. Converting a birthday to a timestamp could move it
// to the previous day in the viewer's time zone.
export function hasReachedAge(birthDate: string, minimum: number, today = new Date()) {
  const cutoff = String(today.getUTCFullYear() - minimum) + today.toISOString().slice(4, 10);
  return birthDate <= cutoff;
}

export const birthDateSchema = z.iso
  .date()
  .refine((value) => value >= '1900-01-01' && hasReachedAge(value, 0), 'invalidBirthDate')
  .refine((value) => hasReachedAge(value, portal.minAge), 'tooYoung');
export const genderSchema = z.enum(['unspecified', 'male', 'female']);
export const instagramSchema = z
  .string()
  .trim()
  .max(31)
  .refine((value) => value === '' || /^@?(?!\.)(?!.*\.\.)[a-zA-Z0-9._]{1,30}(?<!\.)$/u.test(value))
  .transform((value) => value.replace(/^@/u, '').toLowerCase());

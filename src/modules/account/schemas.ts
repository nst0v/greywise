import { z } from 'zod';

import { currencies, locales } from '@/i18n/config';

import {
  birthDateSchema,
  genderSchema,
  instagramSchema,
  telegramHandleSchema,
} from './personal-data';
import { interests, nicknameSchema, timezoneSchema } from './policies';

const privacySchema = z
  .object({
    publicProfile: z.boolean(),
    hideActivity: z.boolean().optional(),
    showBadges: z.boolean(),
    showUploads: z.boolean(),
    showCity: z.boolean(),
    leaderboardOptOut: z.boolean().optional(),
  })
  .strict();
const visibilitySchema = z
  .strictObject({
    showInstagram: z.boolean(),
    showTelegramHandle: z.boolean(),
    showBirthDate: z.boolean(),
    showGender: z.boolean(),
  })
  .partial();
const preferencesSchema = z.object({ email: z.boolean(), telegram: z.boolean() }).strict();
export const onboardingSchema = z
  .object({
    nickname: nicknameSchema.optional(),
    locale: z.enum(locales),
    currency: z.enum(currencies),
    interests: z
      .array(z.enum(interests))
      .max(interests.length)
      .transform((values) => [...new Set(values)]),
    consentPd: z.literal(true),
    consentPdVersion: z.string().min(1).max(64),
    consentRulesVersion: z.string().min(1).max(64),
    consentRules: z.literal(true),
    ageConfirmed: z.literal(true),
    adultConfirmed: z.boolean().default(false),
  })
  .strict();
export const profileSchema = z
  .object({
    locale: z.enum(locales).optional(),
    currency: z.enum(currencies).optional(),
    nickname: nicknameSchema.optional(),
    instagram: instagramSchema.optional(),
    telegramHandle: telegramHandleSchema.optional(),
    gender: genderSchema.optional(),
    birthDate: birthDateSchema.optional(),
    bio: z.string().trim().max(280).optional(),
    city: z.string().trim().max(100).optional(),
    timezone: timezoneSchema.optional(),
    privacy: privacySchema.optional(),
    visibility: visibilitySchema.optional(),
    interests: z.array(z.enum(interests)).max(interests.length).optional(),
    pinnedBadges: z
      .array(z.number().int().positive())
      .max(3)
      .refine((value) => new Set(value).size === value.length)
      .optional(),
    notificationPreferences: preferencesSchema.optional(),
    adultConfirmed: z.boolean().optional(),
  })
  .strict();
export const providerSchema = z
  .object({
    provider: z.enum(['email', 'telegram', 'vk']),
    locale: z.enum(locales).optional(),
  })
  .strict();
export const emptyActionSchema = z.object({ locale: z.enum(locales).optional() }).strict();
export const cropSchema = z
  .object({
    cropX: z.coerce.number().int().nonnegative().optional(),
    cropY: z.coerce.number().int().nonnegative().optional(),
    cropSize: z.coerce.number().int().positive().optional(),
  })
  .refine(
    (value) =>
      [value.cropX, value.cropY, value.cropSize].every((part) => part === undefined) ||
      [value.cropX, value.cropY, value.cropSize].every((part) => part !== undefined),
  );

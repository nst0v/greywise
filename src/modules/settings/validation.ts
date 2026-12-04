import { z } from 'zod';

import { features } from '@/config/features';
import { locales } from '@/i18n/config';

const telegramUrl = z.union([
  z.literal(''),
  z.url().refine((value) => {
    if (!URL.canParse(value)) return false;
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      url.hostname === 't.me' &&
      !url.username &&
      !url.password &&
      !url.port &&
      /^\/[a-zA-Z0-9_]{5,32}$/u.test(url.pathname) &&
      !url.search &&
      !url.hash
    );
  }),
]);
const publicUrl = z
  .url()
  .refine((value) => URL.canParse(value) && ['http:', 'https:'].includes(new URL(value).protocol));
const localized = <T extends z.ZodType>(schema: T) =>
  z.union([schema, z.partialRecord(z.enum(locales), schema.nullish())]);

export const siteSettingsWriteSchema = z
  .object({
    maintenanceMode: z.boolean().optional(),
    maintenanceMessage: localized(z.string().trim().max(600)).nullish(),
    audienceDescription: localized(z.string().trim().max(2000)).nullish(),
    adFormats: z
      .array(
        z.object({
          id: z.string().optional(),
          title: localized(z.string().trim().min(1).max(200)),
          description: localized(z.string().trim().max(2000)).nullish(),
          amount: z.number().int().nonnegative().safe(),
          currency: z.enum(['EUR', 'RUB', 'UAH']),
        }),
      )
      .max(30)
      .nullish(),
    adCases: z
      .array(
        z.object({
          id: z.string().optional(),
          title: localized(z.string().trim().min(1).max(200)),
          body: localized(z.string().trim().min(1).max(5000)),
          placeholder: z.boolean().nullish(),
        }),
      )
      .max(30)
      .nullish(),
    siteTitle: localized(z.string().trim().max(200)).nullish(),
    siteDescription: localized(z.string().trim().max(600)).nullish(),
    socialLinks: z
      .array(
        z.object({
          id: z.string().optional(),
          label: localized(z.string().trim().min(1)),
          url: publicUrl,
        }),
      )
      .nullish(),
    contactEmails: z
      .array(
        z.object({
          id: z.string().optional(),
          label: localized(z.string().trim()).nullish(),
          email: z.email(),
        }),
      )
      .nullish(),
    mediaKitNumbers: z
      .array(
        z.object({
          id: z.string().optional(),
          value: z.number().int().nonnegative(),
          label: localized(z.string().trim().min(1)),
          measuredAt: z.iso.datetime({ offset: true }).nullish(),
        }),
      )
      .nullish(),
    featureOverrides: z
      .array(
        z.object({
          id: z.string().optional(),
          feature: z.string().refine((value) => Object.hasOwn(features, value)),
          enabled: z.boolean(),
        }),
      )
      .superRefine((overrides, context) => {
        if (new Set(overrides.map((override) => override.feature)).size !== overrides.length)
          context.addIssue({ code: 'custom', message: 'duplicate_feature' });
      })
      .nullish(),
    announcement: localized(z.string().trim().max(160)).nullish(),
    footerCredit: localized(z.string().trim().max(160)).nullish(),
    telegramUrl: localized(telegramUrl).nullish(),
  })
  .passthrough();

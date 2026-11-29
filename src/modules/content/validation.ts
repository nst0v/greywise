import { z } from 'zod';

import { locales } from '@/i18n/config';

const title = z.string().trim().min(1).max(200);
export const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .regex(/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u);
const richText = z
  .object({
    root: z
      .object({
        type: z.literal('root'),
        children: z.array(z.object({ type: z.string() }).passthrough()),
      })
      .passthrough(),
  })
  .passthrough();
const localized = <T extends z.ZodType>(schema: T) =>
  z.union([schema, z.partialRecord(z.enum(locales), schema.nullish())]);

export const pageWriteSchema = z
  .object({
    title: localized(title).optional(),
    slug: localized(slugSchema).optional(),
    body: localized(richText).optional(),
    seoTitle: localized(z.string().trim().max(200)).nullish(),
    seoDescription: localized(z.string().trim().max(500)).nullish(),
    status: z.enum(['draft', 'published']).optional(),
  })
  .passthrough();

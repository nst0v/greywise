import { z } from 'zod';

import { formatSchema, seriesSchema } from '@/modules/feed/series';

const translation = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(50000),
});
const note = translation.extend({ excerpt: z.string().trim().max(600).optional() }).strict();
export const quickPublicationSchema = z.discriminatedUnion('collection', [
  z
    .object({ collection: z.literal('news'), ru: translation.strict(), uk: translation.strict() })
    .strict(),
  z
    .object({
      collection: z.literal('posts'),
      ru: note,
      uk: note,
      format: formatSchema.default('personal'),
      series: seriesSchema.optional(),
      minLevel: z.union([z.literal(0), z.literal(1)]).default(0),
      pinned: z.boolean().default(false),
    })
    .strict(),
]);
export const reelOrderSchema = z
  .object({
    ids: z
      .array(z.number().int().positive())
      .min(1)
      .max(30)
      .refine((ids) => new Set(ids).size === ids.length),
  })
  .strict();
export const batchCaptionSchema = z
  .object({ ru: z.string().trim().min(1).max(2000), uk: z.string().trim().min(1).max(2000) })
  .strict();
export function moveReel<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  if (from < 0 || to < 0 || from >= next.length || to >= next.length) return next;
  const item = next.splice(from, 1)[0];
  if (item !== undefined) next.splice(to, 0, item);
  return next;
}

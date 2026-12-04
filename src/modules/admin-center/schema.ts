import { z } from 'zod';

const translation = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(50000),
});
export const quickPublicationSchema = z
  .object({ collection: z.enum(['posts', 'news']), ru: translation, uk: translation })
  .strict();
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

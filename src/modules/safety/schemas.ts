import { z } from 'zod';

import { reportReasons } from '@/modules/schema/community-constants';

const id = z.number().int().positive().max(2147483647);
export const safetyLocale = z.enum(['ru', 'uk']).default('ru');
export const safetyTargets = [
  'threads',
  'posts_forum',
  'fanUploads',
  'chatMessages',
  'fanQuestions',
  'users',
] as const;
export const reportSchema = z
  .object({
    collection: z.enum(safetyTargets),
    id,
    reason: z.enum(reportReasons),
    details: z.string().trim().max(4000).optional(),
    locale: safetyLocale,
  })
  .strict();
export const safetyActions = [
  'approve',
  'hide',
  'delete',
  'warn',
  'mute24h',
  'mute7d',
  'ban',
  'shadowBan',
  'dismiss',
  'revokeTrust',
] as const;
export const resolveSchema = z
  .object({
    targets: z
      .array(z.object({ collection: z.enum(safetyTargets), id }).strict())
      .min(1)
      .max(25),
    action: z.enum(safetyActions),
    reason: z.string().trim().min(1).max(2000),
    template: id.optional(),
    locale: safetyLocale,
  })
  .strict();
export const appealSchema = z
  .object({ action: id, message: z.string().trim().min(1).max(4000), locale: safetyLocale })
  .strict();
export const reviewAppealSchema = z
  .object({
    id,
    decision: z.enum(['approved', 'rejected']),
    reason: z.string().trim().min(1).max(2000),
    locale: safetyLocale,
  })
  .strict();
export const queueSchema = z
  .object({
    locale: safetyLocale,
    page: z.coerce.number().int().min(1).max(10000).default(1),
    kind: z.enum(['reports', 'content', 'appeals']).default('reports'),
    reason: z.enum(reportReasons).optional(),
    status: z.enum(['pending', 'reviewing', 'resolved', 'dismissed']).default('pending'),
  })
  .strict();
export const contextSchema = z
  .object({
    collection: z.enum(safetyTargets),
    id: z.coerce.number().int().positive(),
    locale: safetyLocale,
  })
  .strict();
export function parseSafety<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new SafetyValidationError();
  return parsed.data;
}
export class SafetyValidationError extends Error {
  readonly status = 400;
}
export type SafetyTarget = (typeof safetyTargets)[number];
export type SafetyAction = (typeof safetyActions)[number];

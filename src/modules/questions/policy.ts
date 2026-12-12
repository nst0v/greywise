import { z } from 'zod';

import { locales } from '@/i18n/config';

const id = z.number().int().positive().max(2147483647);
export const questionId = z
  .string()
  .regex(/^[1-9]\d{0,9}$/u)
  .transform(Number)
  .pipe(id);
const locale = z.enum(locales);
export const submitSchema = z
  .object({
    requestId: z.uuid(),
    body: z.string().trim().min(1).max(600),
    language: locale,
  })
  .strict();
export const targetSchema = z.object({ id }).strict();
export const stateSchema = targetSchema.extend({ active: z.boolean() });
export const draftSchema = targetSchema.extend({
  locale,
  kind: z.enum(['answer', 'post']),
  ru: z.string().trim().max(5000).optional(),
  uk: z.string().trim().max(5000).optional(),
});
export const replySchema = targetSchema.extend({
  ru: z.string().trim().min(1).max(5000),
  uk: z.string().trim().min(1).max(5000),
});
export const tabs = ['popular', 'new', 'answered', 'mine', 'saved'] as const;
export type QuestionTab = (typeof tabs)[number];
export const readSchema = z
  .object({
    tab: z.enum(tabs).default('popular'),
    locale,
    id: questionId.optional(),
    cursor: z.string().max(2000).optional(),
  })
  .strict();
export const day = 86400_000;
export function questionQuota(dates: readonly string[], now = Date.now()) {
  const times = dates
    .map(Date.parse)
    .filter((time) => time > now - day)
    .sort((a, b) => a - b);
  const next = times.at(-2) ?? times.at(-1);
  return {
    remaining: Math.max(0, 2 - times.length),
    next: next === undefined ? null : new Date(next + day).toISOString(),
  };
}

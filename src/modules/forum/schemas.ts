import { z } from 'zod';

import { reactionTypes, reportReasons } from '@/modules/schema/community-constants';

const id = z.number().int().positive().max(2147483647);
const locale = z.enum(['ru', 'uk']).default('ru');
const body = z.string().trim().min(1).max(5000);
const images = z
  .array(id)
  .max(4)
  .refine((value) => value.length === new Set(value).size)
  .default([]);
const target = z.enum(['threads', 'posts_forum']);
const ownedTarget = { post: id.optional(), thread: id.optional(), locale };
const oneTarget = (value: { post?: number; thread?: number }) =>
  (value.post === undefined) !== (value.thread === undefined);
export const forumActionSchemas = {
  createThread: z
    .object({
      category: id,
      title: z.string().trim().min(1).max(200),
      body,
      language: z.enum(['ru', 'uk', 'other']),
      images,
      locale,
    })
    .strict(),
  reply: z.object({ thread: id, parent: id.optional(), body, images, locale }).strict(),
  edit: z
    .object({ ...ownedTarget, body, images: images.optional() })
    .strict()
    .refine(oneTarget),
  delete: z.object(ownedTarget).strict().refine(oneTarget),
  reaction: z
    .object({ collection: target, id, type: z.enum(reactionTypes), active: z.boolean(), locale })
    .strict(),
  follow: z.object({ thread: id, active: z.boolean(), locale }).strict(),
  report: z
    .object({
      collection: target,
      id,
      reason: z.enum(reportReasons),
      details: z.string().trim().max(4000).optional(),
      locale,
    })
    .strict(),
  moderate: z
    .object({
      thread: id,
      action: z.enum(['title', 'move', 'lock', 'pin', 'merge', 'hide']),
      title: z.string().trim().min(1).max(200).optional(),
      category: id.optional(),
      target: id.optional(),
      active: z.boolean().optional(),
      locale,
    })
    .strict(),
  warn: z.object({ user: id, reason: z.string().trim().min(1).max(2000), locale }).strict(),
  mute: z
    .object({
      user: id,
      reason: z.string().trim().min(1).max(2000),
      minutes: z.number().int().min(1).max(43_200),
      locale,
    })
    .strict(),
};
export const forumActionName = z.enum([
  'createThread',
  'reply',
  'edit',
  'delete',
  'reaction',
  'follow',
  'report',
  'moderate',
  'warn',
  'mute',
]);
export type ForumAction = keyof typeof forumActionSchemas;
export type ForumActionInput<A extends ForumAction> = z.infer<(typeof forumActionSchemas)[A]>;
export type ForumActionResult = {
  ok: true;
  pending?: boolean;
  id?: number;
  url?: string;
  active?: boolean;
  count?: number;
};

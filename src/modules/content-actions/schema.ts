import { z } from 'zod';

import { reactionTypes } from '@/modules/schema/community-constants';

const common = { id: z.number().int().positive(), locale: z.enum(['ru', 'uk']).default('ru') };
export const contentActionSchemas = {
  discuss: z
    .object({ ...common, collection: z.enum(['videos', 'events', 'posts', 'news']) })
    .strict(),
  reaction: z
    .object({
      ...common,
      collection: z.enum(['videos', 'events', 'posts', 'news', 'threads']),
      type: z.enum(reactionTypes).default('heart'),
      active: z.boolean().optional(),
    })
    .strict(),
  favorite: z
    .object({
      ...common,
      collection: z.enum(['galleryItems', 'posts']),
      active: z.boolean().optional(),
    })
    .strict(),
  attendance: z
    .object({ ...common, collection: z.literal('events'), active: z.boolean().optional() })
    .strict(),
  waitlist: z
    .object({
      ...common,
      collection: z.literal('courses'),
      email: z
        .email()
        .max(254)
        .transform((value) => value.trim().toLowerCase()),
    })
    .strict(),
  comment: z
    .object({
      ...common,
      collection: z.enum(['threads', 'posts']),
      body: z.string().trim().min(1).max(5000),
    })
    .strict(),
};
export const actionName = z.enum([
  'discuss',
  'reaction',
  'favorite',
  'attendance',
  'waitlist',
  'comment',
]);

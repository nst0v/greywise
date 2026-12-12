import { z } from 'zod';

const locale = z.enum(['ru', 'uk']).default('ru');
const cursor = z.string().max(2000).optional();
const id = z.coerce.number().int().positive().max(2147483647);
export const forumReadSchemas = {
  categories: z.object({ locale }),
  comments: z.object({ id, locale, cursor }).strict(),
  threads: z.object({
    locale,
    cursor,
    category: z.string().max(150).optional(),
    filter: z.enum(['new', 'hot', 'top', 'unanswered', 'mine', 'followed']).default('new'),
    language: z.enum(['ru', 'uk', 'other']).optional(),
  }),
  thread: z.object({
    locale,
    id,
    cursor,
    sort: z.enum(['oldest', 'newest', 'top']).default('oldest'),
  }),
  search: z.object({ locale, cursor, q: z.string().trim().min(2).max(100) }),
  mentions: z.object({ q: z.string().trim().min(1).max(30) }),
  activity: z.object({ thread: id, since: z.iso.datetime(), locale }),
  reactors: z.object({
    collection: z.enum(['threads', 'posts_forum']),
    id,
    cursor,
    type: z.enum(['fire', 'heart', 'tears', 'laugh', 'clap']).optional(),
    locale,
  }),
};
export const forumReadName = z.enum([
  'categories',
  'comments',
  'threads',
  'thread',
  'search',
  'mentions',
  'activity',
  'reactors',
]);

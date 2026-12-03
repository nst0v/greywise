import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';

import { isEnabled } from '@/config/features';
import { getPayloadClient } from '@/lib/payload';
import { AuthError } from '@/modules/auth/errors';

import type { Locale } from '@/i18n/config';
import type { Thread } from '@/payload-types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';

const sourceCollections = ['videos', 'events', 'posts', 'news'] as const;
const sourceFeatures = { videos: 'watch', events: 'events', posts: 'blog', news: 'blog' } as const;
const categories = {
  videos: { slug: 'clips', ru: 'Клипы', uk: 'Кліпи' },
  events: { slug: 'events', ru: 'Встречи', uk: 'Зустрічі' },
  posts: { slug: 'journal', ru: 'Журнал', uk: 'Журнал' },
  news: { slug: 'news', ru: 'Новости команды', uk: 'Новини команди' },
} as const;
export const plainBody = (text: string): Thread['body'] => ({
  root: {
    type: 'root',
    version: 1,
    direction: null,
    format: '',
    indent: 0,
    children: [
      {
        type: 'paragraph',
        version: 1,
        direction: null,
        format: '',
        indent: 0,
        children: [
          { type: 'text', version: 1, text, detail: 0, format: 0, mode: 'normal', style: '' },
        ],
      },
    ],
  },
});
export async function authorizeThread(
  payload: Payload,
  req: PayloadRequest,
  id: number,
  locale: Locale,
) {
  if (!isEnabled('forum')) throw new AuthError('forbidden', 404);
  const thread = await payload.findByID({
    collection: 'threads',
    id,
    req,
    overrideAccess: false,
    depth: 0,
  });
  const collection = sourceCollections.find((candidate) => candidate === thread.linkedCollection);
  if (!collection || !thread.linkedId || !isEnabled(sourceFeatures[collection]))
    throw new AuthError('forbidden', 404);
  const source = await payload.findByID({
    collection,
    id: thread.linkedId,
    req,
    locale,
    overrideAccess: false,
    depth: 0,
  });
  if (source._status !== 'published') throw new AuthError('forbidden', 404);
  return thread;
}
export async function ensureDiscussion(
  payload: Payload,
  req: PayloadRequest,
  collection: (typeof sourceCollections)[number],
  source: { id: number; title?: string },
  locale: Locale,
) {
  if (!isEnabled('forum') || !req.user) throw new AuthError('forbidden', 404);
  const tx = await req.transactionID;
  const session = tx ? payload.db.sessions?.[String(tx)] : undefined;
  if (!session) throw new AuthError('unavailable', 503);
  const db = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
  await db.execute(
    sql`SELECT id FROM ${sql.identifier(collection)} WHERE id=${source.id} FOR UPDATE`,
  );
  const existing = await payload.find({
    collection: 'threads',
    req,
    overrideAccess: false,
    depth: 0,
    limit: 1,
    where: {
      and: [{ linkedCollection: { equals: collection } }, { linkedId: { equals: source.id } }],
    },
  });
  let thread = existing.docs[0];
  if (!thread) {
    const config = categories[collection];
    await db.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`discussion:${config.slug}`}))`);
    const found = await payload.find({
      collection: 'forumCategories',
      req,
      locale,
      overrideAccess: false,
      depth: 0,
      limit: 1,
      where: { slug: { equals: config.slug } },
    });
    let category = found.docs[0];
    if (!category) {
      category = await payload.create({
        collection: 'forumCategories',
        req: { ...req, locale: 'ru' },
        locale: 'ru',
        overrideAccess: true,
        depth: 0,
        data: {
          title: config.ru,
          slug: config.slug,
          _status: 'draft',
          isHidden: collection === 'news',
        },
      });
      await payload.update({
        collection: 'forumCategories',
        id: category.id,
        req: { ...req, locale: 'uk' },
        locale: 'uk',
        overrideAccess: true,
        data: { title: config.uk, slug: config.slug, _status: 'draft' },
      });
      category = await payload.update({
        collection: 'forumCategories',
        id: category.id,
        req: { ...req, locale: 'ru' },
        locale: 'ru',
        overrideAccess: true,
        data: { _status: 'published' },
      });
    }
    thread = await payload.create({
      collection: 'threads',
      req,
      overrideAccess: false,
      depth: 0,
      data: {
        category: category.id,
        author: req.user.id,
        title: source.title ?? config[locale],
        body: plainBody(source.title ?? config[locale]),
        language: locale,
        linkedCollection: collection,
        linkedId: source.id,
      },
    });
  }
  return `/${locale}/community/t/${thread.id}-discussion`;
}
export async function getDiscussion(id: number, locale: Locale, headers: Headers, page = 1) {
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers });
  const req = await createLocalReq({ user: user ?? undefined, req: { headers } }, payload);
  const thread = await authorizeThread(payload, req, id, locale);
  const replies = await payload.find({
    collection: 'posts_forum',
    req,
    overrideAccess: false,
    depth: 0,
    limit: 30,
    page,
    sort: 'createdAt',
    where: { thread: { equals: id } },
    select: { body: true, createdAt: true },
  });
  return {
    title: thread.title,
    id: thread.id,
    authenticated: Boolean(user),
    replies: replies.docs.map((reply) => ({
      id: reply.id,
      body: reply.body,
      createdAt: reply.createdAt,
    })),
    page: replies.page ?? 1,
    totalPages: replies.totalPages,
  };
}

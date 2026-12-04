import { sql } from '@payloadcms/db-postgres';

import { isEnabled } from '@/config/features';
import { getCatalog } from '@/i18n/messages';

import { seedForumCategories } from './seed';

import type { Thread } from '@/payload-types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { CollectionBeforeChangeHook, Payload, PayloadRequest } from 'payload';

export const forumSourceCollections = [
  'videos',
  'tracks',
  'events',
  'posts',
  'news',
  'fanUploads',
] as const;
export type ForumSource = (typeof forumSourceCollections)[number];
const categorySlugs = {
  videos: 'clips',
  tracks: 'music',
  events: 'concerts',
  posts: 'news',
  news: 'news',
  fanUploads: 'fan-art',
} as const;

export const protectLinkedThread: CollectionBeforeChangeHook = async ({
  data,
  originalDoc,
  req,
}) => {
  const values: Record<string, unknown> = { ...originalDoc, ...data };
  const collection = forumSourceCollections.find(
    (candidate) => candidate === values.linkedCollection,
  );
  if (!collection || typeof values.linkedId !== 'number') return data;
  const source = await req.payload.findByID({
    collection,
    id: values.linkedId,
    req,
    overrideAccess: true,
    depth: 0,
    trash: true,
  });
  const gates = await linkedSourceGates(source, collection, req);
  return { ...data, ...gates };
};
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

export async function syncContentThread(
  payload: Payload,
  req: PayloadRequest,
  collection: ForumSource,
  id: number,
  removed = false,
) {
  if (!isEnabled('forum') || req.context.forumLinkSync === true) return null;
  const transactionID = await req.transactionID;
  const session = transactionID ? payload.db.sessions?.[String(transactionID)] : undefined;
  if (!session) throw new Error('Content discussions require the publication transaction.');
  const db = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
  await db.execute(
    sql`SELECT pg_advisory_xact_lock(hashtext(${`forum-content:${collection}:${id}`}))`,
  );
  if (removed) {
    await db.execute(
      sql`UPDATE threads SET linked_published=false WHERE linked_collection=${collection} AND linked_id=${id}`,
    );
    return null;
  }
  const source = await payload.findByID({
    collection,
    id,
    req,
    locale: 'ru',
    fallbackLocale: false,
    overrideAccess: true,
    depth: 0,
  });
  const existing = await payload.find({
    collection: 'threads',
    req,
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { linkedCollection: { equals: collection }, linkedId: { equals: id } },
  });
  const thread = existing.docs[0];
  const { minLevel, linkedPublished } = await linkedSourceGates(source, collection, req);
  if (thread) {
    await db.execute(
      sql`UPDATE threads SET min_level=${minLevel}, linked_published=${linkedPublished} WHERE id=${thread.id}`,
    );
    return thread;
  }
  const title =
    'title' in source
      ? source.title
      : source.caption?.slice(0, 200) ||
        source.textBody?.slice(0, 100) ||
        (await getCatalog(source.language === 'uk' ? 'uk' : 'ru', ['fans'])).fans.open;
  if (!linkedPublished || !title) return null;
  await db.execute(sql`SELECT pg_advisory_xact_lock(hashtext('forum-categories-seed'))`);
  const category = await payload.find({
    collection: 'forumCategories',
    req,
    overrideAccess: true,
    trash: true,
    locale: 'ru',
    depth: 0,
    limit: 1,
    where: { slug: { equals: categorySlugs[collection] } },
  });
  if (category.docs[0]?.deletedAt) return null;
  if (!category.docs[0]) await seedForumCategories(payload, req);
  const categoryId =
    category.docs[0]?.id ??
    (
      await payload.find({
        collection: 'forumCategories',
        req,
        overrideAccess: true,
        locale: 'ru',
        depth: 0,
        limit: 1,
        where: { slug: { equals: categorySlugs[collection] } },
      })
    ).docs[0]?.id;
  if (!categoryId) throw new Error('Missing forum category.');
  let authorId =
    'author' in source && source.author
      ? typeof source.author === 'number'
        ? source.author
        : source.author.id
      : req.user?.id;
  if (!authorId) {
    const artists = await payload.find({
      collection: 'users',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      sort: 'id',
      select: { nickname: true },
      where: {
        roles: { in: ['artist', 'admin'] },
        bannedAt: { exists: false },
        deletedAt: { exists: false },
      },
    });
    authorId = artists.docs[0]?.id;
  }
  if (!authorId) return null;
  return payload.create({
    collection: 'threads',
    req: { ...req, context: { ...req.context, forumMutation: true } },
    overrideAccess: true,
    depth: 0,
    data: {
      category: categoryId,
      status: 'visible',
      author: authorId,
      title,
      markdown: title,
      body: plainBody(title),
      language: 'language' in source ? source.language : 'ru',
      linkedCollection: collection,
      linkedId: id,
      minLevel,
      linkedPublished,
      isOfficial: collection !== 'fanUploads',
      lastPostAt:
        'publishedAt' in source && source.publishedAt
          ? source.publishedAt
          : new Date().toISOString(),
    },
  });
}

async function linkedSourceGates(
  source: {
    _status?: string | null;
    status?: string | null;
    isAdult?: boolean | null;
    publishedAt?: string | null;
    deletedAt?: string | null;
    minLevel?: number | null;
    album?: number | { id: number } | null;
  },
  collection: ForumSource,
  req: PayloadRequest,
) {
  let minLevel = source.minLevel ?? 0;
  let linkedPublished =
    !source.deletedAt &&
    source._status === 'published' &&
    (!source.publishedAt || Date.parse(source.publishedAt) <= Date.now());
  if (collection === 'fanUploads')
    linkedPublished = !source.deletedAt && source.status === 'approved' && !source.isAdult;
  if (collection === 'tracks') {
    if (!source.album) linkedPublished = false;
    else {
      const album = await req.payload.findByID({
        collection: 'albums',
        trash: true,
        id: typeof source.album === 'number' ? source.album : source.album.id,
        req,
        overrideAccess: true,
        depth: 0,
      });
      minLevel = Math.max(minLevel, album.minLevel ?? 0);
      linkedPublished =
        linkedPublished &&
        !album.deletedAt &&
        album._status === 'published' &&
        album.isPublished === true &&
        (!album.publishedAt || Date.parse(album.publishedAt) <= Date.now());
    }
  }
  return { minLevel, linkedPublished };
}

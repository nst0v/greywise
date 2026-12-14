import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';

import { env } from '@/lib/env';
import { plainBody } from '@/modules/forum/content-threads';

import { conversations } from './channel-comments';
import { assertDemoDatabase } from './guard';
import { demoContext, demoWriter } from './writer';

import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';

export async function addPostConversations(
  req: PayloadRequest,
  db: Pick<PostgresAdapter['drizzle'], 'execute'>,
) {
  const { payload } = req;
  const read = {
    req,
    overrideAccess: true,
    depth: 0,
    locale: 'ru',
    fallbackLocale: false,
  } as const;
  const result = { comments: 0, hearts: 0 };
  const real = await payload.count({
    ...read,
    collection: 'posts',
    trash: true,
    where: { demo: { not_equals: true } },
  });
  if (real.totalDocs) return result;
  const [artist] = (
    await payload.find({
      ...read,
      collection: 'users',
      limit: 1,
      where: { demo: { equals: true }, roles: { contains: 'artist' } },
    })
  ).docs;
  const [category] = (
    await payload.find({
      ...read,
      collection: 'forumCategories',
      limit: 1,
      where: { slug: { equals: 'news' }, _status: { equals: 'published' } },
    })
  ).docs;
  if (!artist || !category) return result;
  const fans = (
    await payload.find({
      ...read,
      collection: 'users',
      limit: 60,
      sort: 'id',
      select: { nickname: true },
      where: {
        demo: { equals: true },
        roles: { contains: 'fan' },
        bannedAt: { exists: false },
        anonymizedAt: { exists: false },
        deletedAt: { exists: false },
      },
    })
  ).docs;
  const writer = demoWriter(payload, undefined, req);
  const posts = await payload.find({
    ...read,
    collection: 'posts',
    limit: conversations.length,
    where: {
      slug: { in: conversations.map((c) => c.slug) },
      author: { equals: artist.id },
      demo: { equals: true },
      _status: { equals: 'published' },
      minLevel: { equals: 0 },
    },
    select: { slug: true, title: true, publishedAt: true },
  });
  if (!posts.docs.length || posts.hasNextPage) return result;
  const ids = sql.join(
    posts.docs.map((post) => sql`${post.id}`),
    sql`, `,
  );
  await db.execute(sql`SELECT id FROM posts WHERE id IN (${ids}) ORDER BY id FOR UPDATE`);
  await db.execute(
    sql`SELECT id FROM threads WHERE linked_collection='posts' AND linked_id IN (${ids}) ORDER BY id FOR UPDATE`,
  );
  const active = await db.execute(sql`
    SELECT target_id::int AS id FROM reactions WHERE target_collection='posts' AND target_id IN (${ids})
    UNION SELECT t.linked_id::int FROM threads t WHERE t.linked_collection='posts' AND t.linked_id IN (${ids})
      AND EXISTS (SELECT 1 FROM posts_forum r WHERE r.thread_id=t.id)`);
  const occupied = new Set(active.rows.map((row) => Number(row.id)));
  const links = await payload.find({
    ...read,
    collection: 'threads',
    limit: posts.docs.length,
    trash: true,
    where: { linkedCollection: { equals: 'posts' }, linkedId: { in: posts.docs.map((p) => p.id) } },
  });
  if (links.hasNextPage) return result;
  for (const [position, sample] of conversations.entries()) {
    const post = posts.docs.find((p) => p.slug === sample.slug);
    if (
      !post?.publishedAt ||
      occupied.has(post.id) ||
      post.title !== sample.title ||
      fans.length < sample.hearts
    )
      continue;
    const start = Date.parse(post.publishedAt);
    const now = Date.now();
    if (start >= now) continue;
    const linked = links.docs.find((t) => t.linkedId === post.id);
    if (
      linked &&
      (!linked.demo ||
        linked.deletedAt ||
        linked.isLocked ||
        !linked.linkedPublished ||
        linked.status !== 'visible' ||
        linked.title !== post.title ||
        linked.markdown !== sample.opening ||
        linked.editedAt ||
        linked.category !== category.id)
    )
      continue;
    const thread =
      linked ??
      (await writer.create('threads', {
        category: category.id,
        author: artist.id,
        title: post.title,
        markdown: sample.opening,
        body: plainBody(sample.opening),
        language: 'ru',
        status: 'visible',
        isOfficial: true,
        linkedCollection: 'posts',
        linkedId: post.id,
        linkedPublished: true,
        createdAt: post.publishedAt,
        lastPostAt: post.publishedAt,
      }));
    const participants = fans
      .slice((position * 7) % fans.length)
      .concat(fans.slice(0, (position * 7) % fans.length));
    for (const [index, text] of sample.messages.entries()) {
      const author = participants[index];
      if (!author) throw new Error('Missing demo comment author');
      const comment = await writer.create('posts_forum', {
        thread: thread.id,
        author: author.id,
        body: plainBody(text),
        markdown: text,
        status: 'visible',
        depth: 0,
        createdAt: new Date(
          start + ((now - start) * (index + 1)) / (sample.messages.length + 1),
        ).toISOString(),
      });
      if (comment.status !== 'visible') throw new Error('Expected a visible demo reply.');
      result.comments++;
    }
    for (const fan of participants.slice(0, sample.hearts)) {
      await writer.create('reactions', {
        user: fan.id,
        targetCollection: 'posts',
        targetId: post.id,
        type: 'heart',
      });
      result.hearts++;
    }
    await db.execute(sql`UPDATE threads SET replies_count=${sample.messages.length},
      last_post_at=(SELECT max(created_at) FROM posts_forum WHERE thread_id=${thread.id} AND demo)
      WHERE id=${thread.id} AND demo`);
  }
  if (result.comments)
    await db.execute(sql`UPDATE forum_categories c SET
    threads_count=(SELECT count(*) FROM threads WHERE category_id=c.id AND status='visible' AND deleted_at IS NULL),
    posts_count=(SELECT count(*) FROM posts_forum p JOIN threads t ON p.thread_id=t.id WHERE t.category_id=c.id AND t.status='visible' AND t.deleted_at IS NULL AND p.status='visible' AND p.deleted_at IS NULL),
    last_post_at=(SELECT max(last_post_at) FROM threads WHERE category_id=c.id AND status='visible' AND deleted_at IS NULL)
    WHERE c.id=${category.id}`);
  return result;
}

export async function seedPostConversations(payload: Payload) {
  assertDemoDatabase(env.DATABASE_URI, env.NODE_ENV, 'participation');
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Demo comments require a transaction.');
  try {
    const req = await createLocalReq(
      { req: { transactionID, context: { ...demoContext } } },
      payload,
    );
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new Error('Missing transaction');
    const result = await addPostConversations(
      req,
      session.db as Pick<PostgresAdapter['drizzle'], 'execute'>,
    );
    await payload.db.commitTransaction(transactionID);
    return result;
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}

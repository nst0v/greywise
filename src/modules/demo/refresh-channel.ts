import 'server-only';

import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { z } from 'zod';

import { env } from '@/lib/env';
import { plainBody } from '@/modules/forum/content-threads';

import { addJournalNotes, demoAuthor } from './blog';
import { demoEpisode } from './channel';
import { conversations } from './channel-comments';
import { channelPost, journalNotes, notebook } from './channel-posts';
import { validateDemoCopy } from './copy-validation';
import { chatReply } from './fan-posts.ru';
import { assertDemoDatabase } from './guard';
import { addPostConversations } from './post-comments';
import { previousPosts, previousThreads } from './previous-channel';
import { demoThreads } from './seed-community';
import { demoContext, demoDate } from './writer';

import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';

type Database = Pick<PostgresAdapter['drizzle'], 'execute'>;
const digest = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex');

async function refreshPosts(req: PayloadRequest, db: Database, now: number) {
  const { payload } = req;
  const artist = await demoAuthor(payload, req);
  await db.execute(
    sql`SELECT id FROM posts WHERE demo AND author_id=${artist.id} ORDER BY id FOR UPDATE`,
  );
  // Check both languages together. Payload generates block IDs and relation IDs on each seed.
  // Ignore those IDs in the checksum, and require the original published version and demo cover.
  const posts = await db.execute(sql`
    SELECT p.id,l.slug,p.pinned,p.series,p.format,p.min_level,split_part(m.filename,'-art-',2) AS cover,
      max(l.title) FILTER (WHERE l._locale='ru') AS title,
      jsonb_agg(jsonb_build_array(l.title,l.subtitle,l.excerpt,l.body
        #- '{root,children,3,fields,id}' #- '{root,children,4,fields,id}' #- '{root,children,5,fields,id}'
        #- '{root,children,4,fields,images}' #- '{root,children,5,fields,course}') ORDER BY l._locale::text) AS content
    FROM posts p
    JOIN posts_locales l ON l._parent_id=p.id
    JOIN _posts_v v ON v.parent_id=p.id AND v.latest AND v.version_demo AND v.version__status='published'
    JOIN _posts_v_locales vl ON vl._parent_id=v.id AND vl._locale=l._locale
    LEFT JOIN media m ON m.id=p.cover_id
    WHERE p.demo AND p.author_id=${artist.id} AND p.deleted_at IS NULL AND p._status='published'
      AND NOT p.single_language AND p.published_at<=now() AND p.legacy_id IS NULL AND p.legacy_url IS NULL
      AND l.seo_title IS NULL AND l.seo_description IS NULL AND l.seo_image_id IS NULL
      AND vl.version_body=l.body AND vl.version_title=l.title AND vl.version_slug=l.slug
      AND vl.version_excerpt=l.excerpt AND vl.version_subtitle IS NOT DISTINCT FROM l.subtitle
      AND v.version_cover_id IS NOT DISTINCT FROM p.cover_id
      AND (p.cover_id IS NULL OR (m.demo AND m.filename ~ '^demo-[a-f0-9-]{36}-art-[0-9]+[.]webp$'))
      AND (SELECT count(*) FROM _posts_v h WHERE h.parent_id=p.id)
        IN (3, CASE WHEN p.series='together' THEN 6 WHEN p.cover_id IS NOT NULL THEN 4 ELSE 3 END)
    GROUP BY p.id,l.slug,m.filename HAVING count(*)=2
  `);
  const changed = new Set<number>();
  for (const row of posts.rows) {
    const { id, slug, title } = z
      .object({ id: z.int(), slug: z.string(), title: z.string() })
      .parse(row);
    const post = [...notebook, ...journalNotes].find((entry) => entry.slug === slug);
    const hash = digest([
      row.pinned,
      row.series,
      row.format,
      row.min_level,
      row.cover,
      row.content,
    ]);
    if (!post || previousPosts.get(slug) !== hash) continue;
    const shared = {
      req,
      collection: 'posts',
      id,
      overrideAccess: true,
      depth: 0,
      context: { ...demoContext },
    } as const;
    for (const locale of ['ru', 'uk'] as const) {
      await payload.update({
        ...shared,
        locale,
        draft: true,
        data: {
          ...channelPost(post, locale, now),
          cover: null,
          pinned: slug === 'demo-blog-stories',
          _status: 'draft',
        },
      });
    }
    await payload.update({ ...shared, locale: 'ru', data: { _status: 'published' } });
    changed.add(id);
    // Opening comments can create an official title mirror without a demo flag.
    // Only sync the verbatim generated heading of this fictional author's post.
    await db.execute(sql`
      UPDATE threads SET title=${post.ru[0]},markdown=${post.ru[0]},body=${JSON.stringify(plainBody(post.ru[0]))}::jsonb
      WHERE linked_collection='posts' AND linked_id=${id} AND author_id=${artist.id} AND is_official
        AND status='visible' AND NOT is_locked AND edited_at IS NULL AND deleted_at IS NULL
        AND title=${title} AND markdown=title AND body=${JSON.stringify(plainBody(title))}::jsonb`);
  }
  return changed;
}

const message = z.object({ id: z.int(), markdown: z.string(), body: z.unknown() });
const originalThread = message.extend({
  slug: z.string(),
  title: z.string(),
  post: z.int().nullable(),
  replies: z.array(message),
});

export function replacementThread(input: unknown, changedPosts: ReadonlySet<number>) {
  const parsed = originalThread.safeParse(input);
  if (!parsed.success) return;
  const thread = parsed.data;
  if (thread.post !== null && !changedPosts.has(thread.post)) return;
  if (
    ![thread, ...thread.replies].every((item) =>
      isDeepStrictEqual(item.body, plainBody(item.markdown)),
    )
  )
    return;
  const texts = thread.replies.map((r) => r.markdown);
  const position = previousThreads.indexOf(
    digest([thread.slug, thread.title, thread.markdown, texts]),
  );
  if (position < 0) return;
  const topic = demoThreads[position]?.thread;
  const sample = conversations[position - demoThreads.length];
  const age = topic?.[4] ?? (sample && demoEpisode(sample.slug)?.daysAgo);
  const title = topic?.[1] ?? sample?.title;
  const opening = topic?.[2] ?? sample?.opening;
  const replies = topic?.[3].split(' | ') ?? sample?.messages;
  if (!age || !title || !opening || !replies || replies.length !== texts.length)
    throw new Error('Unmatched demo discussion');
  const write = (id: number, markdown: string) => ({ id, markdown, body: plainBody(markdown) });
  return {
    ...write(thread.id, opening),
    age,
    title,
    replies: thread.replies.map((reply, index) =>
      write(reply.id, z.string().min(1).parse(replies[index])),
    ),
  };
}

async function refreshThreads(db: Database, changedPosts: ReadonlySet<number>, now: number) {
  await db.execute(sql`SELECT id FROM threads WHERE demo ORDER BY id FOR UPDATE`);
  await db.execute(sql`SELECT id FROM posts_forum WHERE demo ORDER BY id FOR UPDATE`);
  const threads = await db.execute(sql`
    SELECT t.id,t.title,t.markdown,t.body,c.slug,
      EXISTS(SELECT 1 FROM posts_forum other WHERE other.thread_id=t.id AND NOT other.demo) AS mixed,
      CASE WHEN t.linked_collection='posts' THEN t.linked_id::int END AS post,
      jsonb_agg(jsonb_build_object('id',r.id,'markdown',r.markdown,'body',r.body) ORDER BY r.id) AS replies
    FROM threads t JOIN forum_categories_locales c ON t.category_id=c._parent_id AND c._locale='ru'
    JOIN users u ON u.id=t.author_id AND u.demo
    JOIN posts_forum r ON r.thread_id=t.id AND r.demo
    JOIN users fan ON fan.id=r.author_id AND fan.demo
    WHERE t.demo AND t.language='ru' AND t.edited_at IS NULL AND t.deleted_at IS NULL
      AND t.status='visible' AND NOT t.is_locked
      AND r.edited_at IS NULL AND r.deleted_at IS NULL AND r.status='visible'
    GROUP BY t.id,c.slug`);
  // Only move the dates forward, and leave the entire timeline intact if a reader joined in.
  const matches = threads.rows.flatMap((row) => {
    const changed = replacementThread(row, changedPosts);
    if (!changed) return [];
    const { age, replies, ...topic } = changed;
    const date = (fraction: number) => (row.mixed ? null : demoDate(now, age * fraction));
    return [
      {
        ...topic,
        start: date(1),
        replies: replies.map((reply, i) => ({
          ...reply,
          start: date(1 - (i + 1) / (replies.length + 1)),
        })),
      },
    ];
  });
  if (!matches.length) return { threads: 0, replies: 0 };
  const replies = matches.flatMap((thread) => thread.replies);
  await db.execute(sql`
    UPDATE threads t SET title=s.title,markdown=s.markdown,body=s.body,created_at=greatest(t.created_at,s.start)
    FROM jsonb_to_recordset(${JSON.stringify(matches.map(({ id, title, markdown, body, start }) => ({ id, title, markdown, body, start })))}::jsonb)
      s(id int,title text,markdown text,body jsonb,start timestamptz)
    WHERE t.demo AND t.id=s.id`);
  await db.execute(sql`
    UPDATE posts_forum r SET markdown=s.markdown,body=s.body,created_at=greatest(r.created_at,s.start)
    FROM jsonb_to_recordset(${JSON.stringify(replies)}::jsonb) s(id int,markdown text,body jsonb,start timestamptz)
    WHERE r.demo AND r.id=s.id`);
  const ids = sql.join(
    matches.filter((t) => t.start).map((t) => sql`${t.id}`),
    sql`,`,
  );
  if (matches.some((t) => t.start)) {
    await db.execute(sql`
      UPDATE threads t SET last_post_at=(SELECT max(r.created_at) FROM posts_forum r WHERE r.thread_id=t.id)
      WHERE t.demo AND t.id IN (${ids})`);
    await db.execute(sql`
      UPDATE forum_categories c SET last_post_at=(
        SELECT max(t.last_post_at) FROM threads t WHERE t.category_id=c.id AND t.status='visible' AND t.deleted_at IS NULL
      ) WHERE c.id IN (SELECT category_id FROM threads WHERE id IN (${ids}))`);
  }
  return { threads: matches.length, replies: replies.length };
}

export async function refreshChannel(payload: Payload) {
  assertDemoDatabase(env.DATABASE_URI, env.NODE_ENV, 'participation');
  const issues = validateDemoCopy();
  if (issues.length) throw new Error(issues.join('\n'));
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Missing local transaction');
  try {
    const db = payload.db.sessions?.[String(transactionID)]?.db as Database | undefined;
    if (!db) throw new Error('Missing local session');
    const request = () =>
      createLocalReq({ req: { transactionID, context: { ...demoContext } } }, payload);
    const now = Date.now();
    const posts = await refreshPosts(await request(), db, now);
    const discussions = await refreshThreads(db, posts, now);
    const chat = await db.execute(sql`UPDATE chat_messages SET text=${chatReply}
      WHERE demo AND language='ru' AND deleted_at IS NULL AND status='visible'
        AND text='Ту, где на подоконнике две чашки. У меня дома точно такие же.'`);
    const added = await addJournalNotes(
      payload,
      now,
      await request(),
      journalNotes.filter((note) => note.slug.startsWith('demo-channel-')),
    );
    // Payload keeps the author on the request. Fan samples have their own authors.
    const activity = await addPostConversations(await request(), db);
    await payload.db.commitTransaction(transactionID);
    return { posts: posts.size, ...discussions, chat: chat.rowCount, added, ...activity };
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}

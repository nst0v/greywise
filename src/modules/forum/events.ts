import { sql } from '@payloadcms/db-postgres';

import { onDomainEvent } from '@/lib/events';

import { forumSourceCollections, syncContentThread } from './content-threads';
import { recomputeHotScores } from './hot';

import type { DomainEvent } from '@/lib/events';
import type { PostgresAdapter } from '@payloadcms/db-postgres';

const relationId = (value: unknown) =>
  typeof value === 'number'
    ? value
    : value && typeof value === 'object' && typeof Reflect.get(value, 'id') === 'number'
      ? Number(Reflect.get(value, 'id'))
      : undefined;
let registered = false;
export function registerForumListeners() {
  if (registered) return;
  registered = true;
  onDomainEvent(async (event) => {
    const collection = forumSourceCollections.find((candidate) => candidate === event.collection);
    if (collection)
      await syncContentThread(
        event.req.payload,
        event.req,
        collection,
        Number(event.id),
        event.operation === 'delete' || Boolean(event.doc.deletedAt),
      );
    if (event.collection === 'albums') {
      const tracks = await event.req.payload.find({
        collection: 'tracks',
        req: event.req,
        overrideAccess: true,
        depth: 0,
        pagination: false,
        where: {
          album: event.operation === 'delete' ? { exists: false } : { equals: Number(event.id) },
        },
        select: { title: true },
      });
      for (const track of tracks.docs)
        await syncContentThread(
          event.req.payload,
          event.req,
          'tracks',
          track.id,
          event.operation === 'delete' || Boolean(event.doc.deletedAt),
        );
    }
    if (event.collection === 'threads' || event.collection === 'posts_forum')
      await updateActivity(event);
    if (event.collection === 'reactions' && event.operation === 'create') {
      await event.req.payload.jobs.queue({
        task: 'forum-notification',
        input: { collection: 'reactions', recordId: Number(event.id) },
        req: event.req,
        overrideAccess: true,
      });
    }
    if (
      (event.collection === 'threads' || event.collection === 'posts_forum') &&
      event.operation === 'create'
    ) {
      await event.req.payload.jobs.queue({
        task: 'forum-notification',
        input: { collection: event.collection, recordId: Number(event.id) },
        req: event.req,
        overrideAccess: true,
      });
    }
  });
}
async function updateActivity(event: DomainEvent) {
  const threadId = event.collection === 'threads' ? Number(event.id) : relationId(event.doc.thread);
  if (!threadId) return;
  const transactionID = await event.req.transactionID;
  const session = transactionID
    ? event.req.payload.db.sessions?.[String(transactionID)]
    : undefined;
  if (!session) throw new Error('Forum activity requires the write transaction.');
  const db = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
  await db.execute(
    sql`UPDATE threads t SET last_post_at=greatest(t.created_at,(SELECT max(p.created_at) FROM posts_forum p WHERE p.thread_id=t.id AND p.status='visible' AND p.deleted_at IS NULL)) WHERE t.id=${threadId}`,
  );
  await db.execute(
    sql`UPDATE forum_categories c SET last_post_at=(SELECT max(coalesce(t.last_post_at,t.created_at)) FROM threads t WHERE t.category_id=c.id AND t.deleted_at IS NULL AND t.status='visible') WHERE c.id IN (SELECT category_id FROM threads WHERE id=${threadId})`,
  );
  await recomputeHotScores(event.req.payload, new Date(), event.req, threadId);
}

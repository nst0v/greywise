import { changeCounter } from '@/lib/db/counters';
import { onDomainEvent } from '@/lib/events';

import type { DomainEvent } from '@/lib/events';

const relationId = (value: unknown): number | undefined => {
  const id: unknown = value && typeof value === 'object' ? Reflect.get(value, 'id') : value;
  return typeof id === 'number' ? id : undefined;
};
let registered = false;
export function registerDomainListeners(): void {
  if (registered) return;
  registered = true;
  onDomainEvent(async (event) => {
    const before = event.operation === 'create' ? undefined : (event.previousDoc ?? event.doc);
    const after = event.operation === 'delete' ? undefined : event.doc;
    if (event.collection === 'reactions') {
      await reactionDelta(event, before, -1);
      await reactionDelta(event, after, 1);
    }
    if (event.collection === 'eventAttendance') {
      for (const [doc, delta] of [
        [before, -1],
        [after, 1],
      ] as const) {
        const id = relationId(doc?.event);
        if (doc?.type === 'going' && id)
          await changeCounter(event.req, 'events', id, 'goingCount', delta);
      }
    }
    if (event.collection === 'threads') {
      for (const [doc, delta] of [
        [before, -1],
        [after, 1],
      ] as const) {
        const id = relationId(doc?.category);
        if (doc && !doc.deletedAt && (!doc.status || doc.status === 'visible') && id)
          await changeCounter(event.req, 'forumCategories', id, 'threadsCount', delta);
      }
      const oldCategory = relationId(before?.category);
      const newCategory = relationId(after?.category);
      const replies = typeof event.doc.repliesCount === 'number' ? event.doc.repliesCount : 0;
      if (before && after && oldCategory && newCategory && oldCategory !== newCategory && replies) {
        await changeCounter(event.req, 'forumCategories', oldCategory, 'postsCount', -replies);
        await changeCounter(event.req, 'forumCategories', newCategory, 'postsCount', replies);
      }
    }
    if (event.collection === 'posts_forum') {
      for (const [doc, delta] of [
        [before, -1],
        [after, 1],
      ] as const) {
        const id = relationId(doc?.thread);
        if (!id || !doc || doc.deletedAt || doc.status !== 'visible') continue;
        await changeCounter(event.req, 'threads', id, 'repliesCount', delta);
        const thread = await event.req.payload.findByID({
          collection: 'threads',
          id,
          req: event.req,
          overrideAccess: true,
          depth: 0,
          select: { category: true },
        });
        const categoryId = relationId(thread.category);
        if (categoryId)
          await changeCounter(event.req, 'forumCategories', categoryId, 'postsCount', delta);
      }
    }
    if (event.collection === 'xpEvents') {
      for (const [doc, delta] of [
        [before, -1],
        [after, 1],
      ] as const) {
        const id = relationId(doc?.user);
        if (id && typeof doc?.amount === 'number' && !doc.revokedAt)
          await changeCounter(event.req, 'users', id, 'xp', doc.amount * delta);
      }
    }
  });
}
async function reactionDelta(
  event: DomainEvent,
  doc: Record<string, unknown> | undefined,
  delta: number,
) {
  const id = relationId(doc?.targetId);
  if (!id) return;
  switch (doc?.targetCollection) {
    case 'threads':
      await changeCounter(event.req, 'threads', id, 'reactionsCount', delta);
      break;
    case 'posts_forum':
      await changeCounter(event.req, 'posts_forum', id, 'reactionsCount', delta);
      break;
    case 'fanUploads':
      await changeCounter(event.req, 'fanUploads', id, 'likesCount', delta);
      break;
  }
}

import { onDomainEvent } from '@/lib/events';
import { storedInstagramSchema, storedTelegramHandleSchema } from '@/modules/account/personal-data';

import { badgeEventTypeSchema, badgeInputSchema } from './schemas';
import { rewardCollections, shouldRevokeSource } from './source-policy';

import type { BadgeFact } from './schemas';
import type { DomainEvent } from '@/lib/events';

const handles = [
  ['instagram', storedInstagramSchema, 'InstagramHandleAdded'],
  ['telegramHandle', storedTelegramHandleSchema, 'TelegramHandleAdded'],
] as const;

// Each network has one lifetime milestone. Keep the handle out of the ledger and job input.
export function socialBadgeFacts(
  { doc, id, previousDoc }: Pick<DomainEvent, 'doc' | 'id' | 'previousDoc'>,
  occurredAt: string,
): BadgeFact[] {
  if (doc.bannedAt || doc.deletedAt || doc.anonymizedAt) return [];
  return handles.flatMap(([field, schema, type]) => {
    if (!doc[field] || previousDoc?.[field] === doc[field] || !schema.safeParse(doc[field]).success)
      return [];
    return [
      {
        key: `${id}:${type}:users:${id}`,
        type,
        userId: Number(id),
        subjectCollection: 'users',
        subjectId: String(id),
        occurredAt,
      },
    ];
  });
}

let registered = false;
export function registerBadgeListeners() {
  if (registered) return;
  registered = true;
  onDomainEvent(async (event) => {
    if (event.req.context.badgesInternal === true) return;
    if (event.type === 'media.listened' && event.req.user) {
      await event.req.payload.jobs.queue({
        task: 'badge-listen',
        input: {
          userId: event.req.user.id,
          trackId: Number(event.id),
          occurredAt: new Date().toISOString(),
        },
        req: event.req,
        overrideAccess: true,
      });
      return;
    }
    if (
      badgeEventTypeSchema.safeParse(event.type).success &&
      event.type !== 'SubscriptionActivated'
    ) {
      const fact = {
        ...event.doc,
        type: event.type,
        subjectCollection: event.collection,
        subjectId: event.doc.subjectId ?? String(event.id),
      };
      if (event.type === 'FanMapPinPlaced') {
        // The map response includes the award. Commit both together and queue delivery as usual.
        const { processBadgeEvent } = await import('./engine');
        await processBadgeEvent(event.req.payload, badgeInputSchema.parse(fact), event.req);
        return;
      }
      await event.req.payload.jobs.queue({
        task: 'badge-event',
        input: { event: fact },
        req: event.req,
        overrideAccess: true,
      });
      return;
    }
    if (!['record.changed', 'record.deleted', 'SubscriptionActivated'].includes(event.type)) return;
    const collection = rewardCollections.find((candidate) => candidate === event.collection);
    if (!collection || collection === 'tracks') return;
    if (collection === 'users' && event.type === 'record.changed') {
      // Include signup and profile edits in the same transaction, even without a running worker.
      for (const fact of socialBadgeFacts(event, new Date().toISOString())) {
        const { processBadgeEvent } = await import('./engine');
        await processBadgeEvent(event.req.payload, fact, event.req);
      }
    }
    if (collection === 'fanOfMonth' && event.previousDoc) {
      const previousUser = relationId(event.previousDoc.user);
      if (previousUser && previousUser !== relationId(event.doc.user))
        await event.req.payload.jobs.queue({
          task: 'badge-event',
          input: {
            event: {
              key: `${previousUser}:FanOfMonth:fanOfMonth:${event.id}`,
              type: 'FanOfMonth',
              userId: previousUser,
              subjectCollection: collection,
              subjectId: String(event.id),
              occurredAt: `${String(event.previousDoc.month)}-01T00:00:00.000Z`,
              revokedAt: new Date().toISOString(),
              operation: 'revoke',
              data: { sourceId: String(event.id) },
            },
          },
          req: event.req,
          overrideAccess: true,
        });
    }
    if (
      collection === 'users' &&
      event.operation === 'update' &&
      event.doc.avatar === event.previousDoc?.avatar &&
      JSON.stringify(event.doc.interests) === JSON.stringify(event.previousDoc?.interests)
    )
      return;
    await event.req.payload.jobs.queue({
      task: 'badge-source',
      input: {
        collection,
        recordId: Number(event.id),
        revoke:
          event.operation === 'delete' ||
          Boolean(
            event.previousDoc &&
            !shouldRevokeSource(collection, event.previousDoc, false) &&
            shouldRevokeSource(collection, event.doc, false),
          ),
        ownerId:
          typeof event.doc.author === 'number'
            ? event.doc.author
            : typeof event.doc.user === 'number'
              ? event.doc.user
              : collection === 'users'
                ? Number(event.id)
                : undefined,
        occurredAt: new Date().toISOString(),
      },
      req: event.req,
      overrideAccess: true,
    });
  });
}

function relationId(value: unknown): number | undefined {
  const id: unknown = value && typeof value === 'object' ? Reflect.get(value, 'id') : value;
  return typeof id === 'number' ? id : undefined;
}

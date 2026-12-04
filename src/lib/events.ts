import type { BadgeEventType } from '@/modules/badges/schemas';
import type { SubscriptionTransitionName } from '@/modules/payments/state';
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionSlug,
  PayloadRequest,
} from 'payload';

export type DomainEvent = {
  type:
    | 'record.changed'
    | 'record.deleted'
    | 'media.listened'
    | SubscriptionTransitionName
    | BadgeEventType;
  collection: CollectionSlug;
  id: number | string;
  operation: 'create' | 'update' | 'delete';
  doc: Record<string, unknown>;
  previousDoc?: Record<string, unknown>;
  req: PayloadRequest;
};
type Listener = (event: DomainEvent) => void | Promise<void>;
const listeners = new Set<Listener>();
export function onDomainEvent(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export async function emitDomainEvent(event: DomainEvent): Promise<void> {
  for (const listener of listeners) await listener(event);
}
export const emitChange: CollectionAfterChangeHook = async ({
  collection,
  doc,
  previousDoc,
  operation,
  req,
}) => {
  if (req.context.demoSeed === true) return doc;
  await emitDomainEvent({
    type: 'record.changed',
    collection: collection.slug,
    id: doc.id,
    operation,
    doc,
    previousDoc,
    req,
  });
  return doc;
};
export const emitDelete: CollectionAfterDeleteHook = async ({ collection, doc, req }) => {
  if (req.context.demoSeed === true) return doc;
  await emitDomainEvent({
    type: 'record.deleted',
    collection: collection.slug,
    id: doc.id,
    operation: 'delete',
    doc,
    req,
  });
  return doc;
};

import { revalidateTag } from 'next/cache';

import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload';

export const contentTag = (collection: string) => `content:${collection}`;

function invalidate(collection: string) {
  try {
    revalidateTag(contentTag(collection));
    revalidateTag('public-content');
  } catch (error) {
    // Payload CLI has no Next cache store; public queries also expire after one minute.
    if (!(error instanceof Error) || !error.message.includes('static generation store'))
      throw error;
  }
}
export const invalidatePublishedContent: CollectionAfterChangeHook = ({
  collection,
  doc,
  previousDoc,
}) => {
  if (doc._status === 'published' || previousDoc?._status === 'published')
    invalidate(collection.slug);
  return doc;
};
export const invalidateDeletedContent: CollectionAfterDeleteHook = ({ collection, doc }) => {
  invalidate(collection.slug);
  return doc;
};

import 'server-only';

import type { CollectionBeforeChangeHook } from 'payload';

// The full editor also allows publishing without entering a date. Draft saves must not
// set the date, and correcting a published post must not send it back to the top.
export const datePublishedPost: CollectionBeforeChangeHook = ({ data, originalDoc }) => {
  if (data._status !== 'published' || data.publishedAt) return data;
  return { ...data, publishedAt: originalDoc?.publishedAt || new Date().toISOString() };
};

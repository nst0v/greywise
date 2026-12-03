import 'server-only';

import { isEnabled } from '@/config/features';
import { AuthError } from '@/modules/auth/errors';
import { relationId } from '@/modules/public-content/sanitize';

import type { Locale } from '@/i18n/config';
import type { Payload, PayloadRequest } from 'payload';

const linkedFeatures = {
  videos: 'watch',
  tracks: 'music',
  events: 'events',
  posts: 'blog',
  news: 'blog',
  fanUploads: 'fanUploads',
} as const;
export async function authorizeForumThread(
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
  if (thread.linkedCollection && thread.linkedId) {
    const collection = (Object.keys(linkedFeatures) as (keyof typeof linkedFeatures)[]).find(
      (key) => key === thread.linkedCollection,
    );
    if (!collection || !isEnabled(linkedFeatures[collection]))
      throw new AuthError('forbidden', 404);
    const doc = await payload.findByID({
      collection,
      id: thread.linkedId,
      req,
      locale,
      overrideAccess: false,
      depth: 0,
    });
    if (
      collection === 'fanUploads'
        ? !('status' in doc) || doc.status !== 'approved' || ('isAdult' in doc && doc.isAdult)
        : !('_status' in doc) || doc._status !== 'published'
    )
      throw new AuthError('forbidden', 404);
    if (collection === 'tracks') {
      const albumId = relationId('album' in doc ? doc.album : undefined);
      if (!albumId) throw new AuthError('forbidden', 404);
      const album = await payload.findByID({
        collection: 'albums',
        id: albumId,
        req,
        locale,
        overrideAccess: false,
        depth: 0,
      });
      if (album._status !== 'published' || !album.isPublished)
        throw new AuthError('forbidden', 404);
    }
  }
  return thread;
}

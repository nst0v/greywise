import 'server-only';

import type { ContentViewer } from '@/modules/access/viewer';

export async function getFavoriteIds(
  viewer: ContentViewer,
  itemIds: number[],
  collection: 'posts' | 'galleryItems' = 'galleryItems',
): Promise<number[]> {
  if (!viewer.user || itemIds.length === 0) return [];
  const ids = [...new Set(itemIds)];
  const result = await viewer.payload.find({
    collection: 'favorites',
    req: viewer.req,
    user: viewer.user,
    overrideAccess: false,
    depth: 0,
    limit: ids.length,
    page: 1,
    select: { targetId: true },
    where: {
      and: [
        { user: { equals: viewer.user.id } },
        { targetCollection: { equals: collection } },
        { targetId: { in: ids } },
      ],
    },
  });
  return result.docs.map((favorite) => favorite.targetId);
}

export async function hasHeartReaction(
  viewer: ContentViewer,
  collection: 'posts' | 'news',
  id: number,
): Promise<boolean> {
  if (!viewer.user) return false;
  const result = await viewer.payload.count({
    collection: 'reactions',
    req: viewer.req,
    user: viewer.user,
    overrideAccess: false,
    where: {
      and: [
        { user: { equals: viewer.user.id } },
        { targetCollection: { equals: collection } },
        { targetId: { equals: id } },
        { type: { equals: 'heart' } },
      ],
    },
  });
  return result.totalDocs > 0;
}

export async function isGoing(viewer: ContentViewer, eventId: number): Promise<boolean> {
  if (!viewer.user) return false;
  const result = await viewer.payload.count({
    collection: 'eventAttendance',
    req: viewer.req,
    user: viewer.user,
    overrideAccess: false,
    where: {
      and: [
        { user: { equals: viewer.user.id } },
        { event: { equals: eventId } },
        { type: { equals: 'going' } },
      ],
    },
  });
  return result.totalDocs > 0;
}

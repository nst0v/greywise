export const rewardCollections = [
  'users',
  'threads',
  'posts_forum',
  'reactions',
  'fanUploads',
  'contests',
  'subscriptions',
  'eventAttendance',
  'courseEnrollments',
  'orders',
  'fanOfMonth',
  'tracks',
] as const;
export type RewardCollection = (typeof rewardCollections)[number];

export function shouldRevokeSource(
  collection: RewardCollection,
  doc: Record<string, unknown>,
  deleted: boolean,
) {
  if (deleted) return true;
  if (['threads', 'posts_forum', 'fanUploads'].includes(collection))
    return (
      Boolean(
        doc.deletedAt ||
        doc.hiddenAt ||
        doc.status === 'hidden' ||
        doc.status === 'pending' ||
        doc.status === 'rejected' ||
        doc.linkedPublished === false,
      ) ||
      (collection === 'fanUploads' && doc.status !== 'approved')
    );
  if (collection === 'orders') return ['refunded', 'canceled'].includes(String(doc.status));
  return false;
}

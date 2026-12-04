import type { CollectionSlug, Payload, Where } from 'payload';

export type ContentFixtureRecord = { collection: CollectionSlug; id: number };
const discussionSources = new Set(['posts', 'videos', 'events', 'news']);
const relationId = (value: number | { id: number }) =>
  typeof value === 'number' ? value : value.id;

export async function cleanupContentFixture(payload: Payload, records: ContentFixtureRecord[]) {
  if (!records.length) return;
  const actorIds = records
    .filter((record) => record.collection === 'users')
    .map((record) => record.id);
  if (actorIds.length !== 1)
    throw new Error('Content cleanup requires its exact synthetic artist.');
  const actors = await payload.find({
    collection: 'users',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { id: { in: actorIds } },
    select: { email: true, roles: true },
  });
  const actor = actors.docs[0];
  if (
    !actor ||
    !/^demo-artist-ru-\d+@greywiese\.invalid$/u.test(actor.email) ||
    !actor.roles.includes('artist')
  )
    throw new Error('Refusing to delete an unverified content fixture actor.');
  const sources = records.filter((record) => discussionSources.has(record.collection));
  const owned = new Set(sources.map((record) => `${record.collection}:${record.id}`));
  const targets = sources.map<Where>((record) => {
    const conditions: Where[] = [
      { linkedCollection: { equals: record.collection } },
      { linkedId: { equals: record.id } },
    ];
    return { and: conditions };
  });
  const threads = await payload.find({
    collection: 'threads',
    overrideAccess: true,
    depth: 0,
    limit: 100,
    where: { or: [{ author: { in: actorIds } }, ...targets] },
    select: { author: true, linkedCollection: true, linkedId: true },
  });
  if (
    threads.hasNextPage ||
    threads.docs.some(
      (thread) =>
        !actorIds.includes(relationId(thread.author)) ||
        !owned.has(`${thread.linkedCollection}:${thread.linkedId}`),
    )
  )
    throw new Error('Refusing to delete a discussion outside the owned fixture graph.');
  const ids = threads.docs.map((thread) => thread.id);
  const checks: { collection: CollectionSlug; where: Where }[] = [
    { collection: 'reactions', where: { user: { in: actorIds } } },
    { collection: 'favorites', where: { user: { in: actorIds } } },
    { collection: 'eventAttendance', where: { user: { in: actorIds } } },
    ...(ids.length
      ? [
          { collection: 'posts_forum' as const, where: { thread: { in: ids } } },
          { collection: 'threadSubscriptions' as const, where: { thread: { in: ids } } },
          { collection: 'postRevisions' as const, where: { thread: { in: ids } } },
          {
            collection: 'reactions' as const,
            where: { targetCollection: { equals: 'threads' }, targetId: { in: ids } },
          },
          {
            collection: 'reports' as const,
            where: { targetCollection: { equals: 'threads' }, targetId: { in: ids } },
          },
        ]
      : []),
  ];
  for (const check of checks) {
    const result = await payload.count({ ...check, overrideAccess: true });
    if (result.totalDocs > 0)
      throw new Error('Refusing to delete fixture participation or discussion history.');
  }
  for (const thread of threads.docs)
    await payload.delete({ collection: 'threads', id: thread.id, overrideAccess: true });
  // Bulk deletion skips roots already removed by a previous interrupted cleanup.
  for (const record of [...records].reverse())
    await payload.delete({
      collection: record.collection,
      where: { id: { equals: record.id } },
      overrideAccess: true,
      trash: true,
    });
}

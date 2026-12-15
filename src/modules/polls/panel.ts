import type { Where } from 'payload';

type Page<T> = { docs: T[]; totalPages: number };
type Query = { where: Where; limit: number; page: number; sort: string[] };
type Find<T> = (query: Query) => Promise<Page<T>>;

// An old bookmark can outlive an archive page or a voting deadline.
async function boundedPage<T>(find: Find<T>, query: Query) {
  let result = await find(query);
  const page = Math.min(query.page, Math.max(1, result.totalPages));
  if (page !== query.page && result.totalPages > 0) result = await find({ ...query, page });
  return { ...result, page };
}

export async function panelPolls<T extends { id: number }>(
  find: Find<T>,
  now: string,
  page: number,
  live: number,
) {
  const active = await boundedPage(find, {
    where: { endsAt: { greater_than: now } },
    limit: 1,
    page: live,
    sort: ['-createdAt', '-id'],
  });
  const sort = ['-endsAt', '-id'];
  const closed = { endsAt: { less_than_equal: now } };
  const current = active.docs[0];
  const pinned = current ?? (await find({ where: closed, limit: 1, page: 1, sort })).docs[0];
  // When the latest result takes the main slot, exclude it before paginating.
  const archive = pinned
    ? await boundedPage(find, {
        where: current ? closed : { and: [closed, { id: { not_equals: pinned.id } }] },
        limit: 2,
        page,
        sort,
      })
    : { docs: [], page: 1, totalPages: 0 };
  return {
    docs: pinned ? [pinned, ...archive.docs] : [],
    page: archive.page,
    totalPages: archive.totalPages,
    hasNextPage: archive.page < archive.totalPages,
    live: active.page,
    totalLive: active.totalPages,
  };
}

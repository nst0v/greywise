import { expect, it, vi } from 'vitest';

import { panelPolls } from './panel';

const now = '2026-12-15T12:00:00Z';
const result = (totalPages: number, ...ids: number[]) => ({
  docs: ids.map((id) => ({ id })),
  totalPages,
});
const reader = () => vi.fn<Parameters<typeof panelPolls<{ id: number }>>[0]>();

it('keeps one ballot alongside each pair of archive results with a single cutoff', async () => {
  const find = reader()
    .mockResolvedValueOnce(result(3, 9))
    .mockResolvedValueOnce(result(4, 5, 4));
  const data = await panelPolls(find, now, 2, 1);
  expect(find.mock.calls).toEqual([
    [{ where: { endsAt: { greater_than: now } }, page: 1, limit: 1, sort: ['-createdAt', '-id'] }],
    [{ where: { endsAt: { less_than_equal: now } }, page: 2, limit: 2, sort: ['-endsAt', '-id'] }],
  ]);
  expect(data).toMatchObject({
    ...result(4, 9, 5, 4),
    live: 1,
    totalLive: 3,
    page: 2,
    hasNextPage: true,
  });
});

it('opens the last available archive page if an old link is out of range', async () => {
  const find = reader()
    .mockResolvedValueOnce(result(1, 4))
    .mockResolvedValueOnce(result(2))
    .mockResolvedValueOnce(result(2, 1));
  const data = await panelPolls(find, now, 99, 1);
  expect(find.mock.calls[2]?.[0]).toMatchObject({ page: 2, limit: 2 });
  expect(data).toMatchObject({ ...result(2, 4, 1), page: 2, hasNextPage: false });
});

it('excludes the featured result before paging when all polls are closed', async () => {
  const find = reader()
    .mockResolvedValueOnce(result(0))
    .mockResolvedValueOnce(result(3, 3))
    .mockResolvedValueOnce(result(1, 2, 1));
  const data = await panelPolls(find, now, 1, 1);
  expect(find.mock.calls[2]?.[0].where.and).toContainEqual({ id: { not_equals: 3 } });
  expect(data).toMatchObject({ ...result(1, 3, 2, 1), totalLive: 0, hasNextPage: false });
});

it('handles an empty archive and an unavailable live page', async () => {
  const find = reader().mockResolvedValue(result(0));
  const data = await panelPolls(find, now, 5, 12);
  expect(data).toMatchObject({ docs: [], page: 1, live: 1, hasNextPage: false });
});

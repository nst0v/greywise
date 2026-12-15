import { NextIntlClientProvider } from 'next-intl';
import { cloneElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

import { PollPanel } from '@/components/features/polls/PollPanel';
import { Providers } from '@/components/providers';
import { listPolls, type PollDisplay } from '@/modules/polls/read';

import polls from '../../messages/uk/polls.json';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn() } }));
vi.mock('@/modules/public-content/service', () => ({ contentViewer: async () => ({}) }));
vi.mock('@/modules/polls/read', () => ({ listPolls: vi.fn() }));

async function panel(page = 1, live = 1) {
  const section = await PollPanel({ locale: 'uk', page, live, tab: 'answered' });
  const localized = cloneElement(section, { locale: 'uk' });
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="uk" timeZone="UTC" messages={{}}>
      <Providers>{localized}</Providers>
    </NextIntlClientProvider>,
  );
}

const empty = {
  page: 1,
  items: [],
  hasNext: false,
  editor: false,
  totalPages: 1,
  totalLive: 0,
  live: 1,
};
it.each([true, false])('keeps the empty state and respects editor access %s', async (editor) => {
  vi.mocked(listPolls).mockResolvedValueOnce({ ...empty, editor });
  const html = await panel();
  expect(html).toContain(polls.empty);
  expect(html).not.toContain('<details');
  expect(html.includes('/admin/collections/polls/create')).toBe(editor);
});

it('offers a local retry when the ballots fail to load', async () => {
  vi.mocked(listPolls).mockRejectedValueOnce(new Error('unavailable'));
  const html = await panel();
  expect(html).toContain(polls.error);
  expect(html).toContain(polls.retry);
  expect(html).not.toContain(polls.empty);
  expect(html).not.toContain('unavailable');
});

const closed: PollDisplay = {
  id: 2,
  open: false,
  canVote: false,
  guest: true,
  endsAt: '2025-01-02T18:00:00Z',
  title: 'Де зняти влог?',
  total: 0,
  selected: null,
  winnerId: null,
  result: null,
  options: [
    { id: 'a', label: 'У парку', votes: 0, percent: 0 },
    { id: 'b', label: 'На березі', votes: 0, percent: 0 },
  ],
};

it('shows the latest result when all votes are closed and keeps older polls in the archive', async () => {
  vi.mocked(listPolls).mockResolvedValueOnce({
    ...empty,
    items: [closed, { ...closed, id: 1, title: 'Про що заспівати?' }],
  });
  const html = await panel();
  const [first, archive] = html.split('<details');
  expect(first).toContain('/uk/polls/2');
  expect(first).toContain(polls.closed);
  expect(archive).toContain('/uk/polls/1');
  expect(html).not.toContain('type="radio"');
  expect(html).not.toContain(polls.winner);
});

const open: PollDisplay = { ...closed, id: 8, open: true, endsAt: '2099-01-02T18:00:00Z' };
const items = [open, closed, { ...closed, id: 1 }];

it('shows only the current ballot until the two previous results are expanded', async () => {
  vi.mocked(listPolls).mockResolvedValueOnce({ ...empty, items, totalLive: 1 });
  const html = await panel();
  const [ballot, archive] = html.split('<details');
  expect(ballot?.match(/<article/g)).toHaveLength(1);
  expect(archive?.match(/<article/g)).toHaveLength(2);
  expect(html).not.toContain('open=""');
  expect(html).not.toContain('<nav');
});

it('puts the pager after the last result and keeps the selected live ballot and tab', async () => {
  vi.mocked(listPolls).mockResolvedValueOnce({
    ...empty,
    items,
    page: 2,
    totalLive: 2,
    live: 2,
    totalPages: 3,
    hasNext: true,
  });
  const html = await panel(2, 2);
  const [ballot, archive] = html.split('<details');
  expect(ballot).toContain('/uk/questions?tab=answered&amp;page=2#polls');
  expect(archive).toContain('open=""');
  expect(archive).toContain('2 / 3');
  expect(archive).toContain('/uk/questions?tab=answered&amp;page=1&amp;live=2#poll-archive');
  expect(archive).toContain('/uk/questions?tab=answered&amp;page=3&amp;live=2#poll-archive');
  expect(archive).toMatch(/<\/article><nav.*<\/nav><\/details>/u);
});

import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), find: vi.fn() }));
vi.mock('@/lib/payload', () => ({ getPayloadClient: () => mocks }));
vi.mock('payload', () => ({ createLocalReq: (input: unknown) => input }));
vi.mock('@/modules/forum/transaction', () => ({ forumTransaction: vi.fn() }));

import { listContests } from './contests';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ user: null });
  mocks.find.mockResolvedValue({ docs: [], page: 1, totalPages: 1 });
});

describe('public contest localization', () => {
  it.each(['ru', 'uk'] as const)(
    'paginates only contests with %s headings and destinations',
    async (locale) => {
      await listContests(locale, new Headers(), 2);
      expect(mocks.find).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'contests',
          locale,
          page: 2,
          limit: 12,
          overrideAccess: false,
          fallbackLocale: false,
          where: { and: [{ title: { exists: true } }, { slug: { exists: true } }] },
        }),
      );
    },
  );

  it('retains the localized slug filter within the existing publication access check', async () => {
    await listContests('ru', new Headers(), 1, 'paper-song');
    expect(mocks.find).toHaveBeenCalledWith(
      expect.objectContaining({
        overrideAccess: false,
        where: {
          and: [
            { title: { exists: true } },
            { slug: { exists: true } },
            { slug: { equals: 'paper-song' } },
          ],
        },
      }),
    );
  });
});

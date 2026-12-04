import { expect, it, vi } from 'vitest';

vi.mock('./visibility', () => ({ visibleThreadsSql: async () => '' }));

import { readCategories } from './queries';

import type { Payload, PayloadRequest } from 'payload';

it.each(['ru', 'uk'] as const)(
  'uses %s category labels and destinations before selecting list/feed scope',
  async (locale) => {
    const find = vi.fn(async () => ({ docs: [] }));
    const execute = vi.fn(async () => ({ rows: [] }));
    const payload = { find, db: { drizzle: { execute } } } as unknown as Payload;
    await readCategories(payload, {} as PayloadRequest, locale);
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        locale,
        fallbackLocale: false,
        overrideAccess: false,
        where: {
          and: [
            { isHidden: { not_equals: true } },
            { title: { exists: true } },
            { slug: { exists: true } },
          ],
        },
      }),
    );
  },
);

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getContentViewer } from '@/modules/access/viewer';

import { getContentDetail } from './service';

import type { ContentViewer } from '@/modules/access/viewer';

vi.mock('next/cache', () => ({ unstable_cache: (callback: () => Promise<unknown>) => callback }));
vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-content-preview': '1' }) }));
vi.mock('@/modules/access/viewer', () => ({ getContentViewer: vi.fn() }));

const client = { find: vi.fn(), findByID: vi.fn() };
const album = {
  id: 1,
  title: 'Ещё не издан',
  slug: 'unreleased',
  _status: 'draft',
  isPublished: false,
  minLevel: 0,
};
beforeEach(() => {
  vi.clearAllMocks();
  client.find.mockImplementation(async ({ draft }: { draft: boolean }) => ({
    docs: draft ? [album] : [],
  }));
  client.findByID.mockResolvedValue(album);
});

describe('album editorial preview', () => {
  it('permits a staff preview before the public release toggle is enabled', async () => {
    vi.mocked(getContentViewer).mockResolvedValue({
      payload: client,
      user: { id: 1, roles: ['artist'] },
      level: 0,
    } as unknown as ContentViewer);
    expect(await getContentDetail('albums', 'unreleased', 'ru')).toMatchObject({
      title: 'Ещё не издан',
    });
    expect(JSON.stringify(client.find.mock.calls[0]?.[0].where)).not.toContain('isPublished');
    expect(client.findByID).toHaveBeenCalledWith(
      expect.objectContaining({ draft: true, overrideAccess: false }),
    );
  });
  it('retains the public toggle and publication filters for a guest supplying the same marker', async () => {
    vi.mocked(getContentViewer).mockResolvedValue({
      payload: client,
      user: null,
      level: 0,
    } as unknown as ContentViewer);
    expect(await getContentDetail('albums', 'unreleased', 'ru')).toBeNull();
    const where = JSON.stringify(client.find.mock.calls[0]?.[0].where);
    expect(where).toContain('isPublished');
    expect(where).toContain('published');
    expect(client.findByID).not.toHaveBeenCalled();
  });
});

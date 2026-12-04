import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getPayloadClient } from '@/lib/payload';
import { lexicalText } from '@/testing/factories/content';

import { getPublicPage, resolvePageSnapshot } from './service';

import type { Payload } from 'payload';

vi.mock('@/lib/payload', () => ({ getPayloadClient: vi.fn() }));

const client = { auth: vi.fn(), find: vi.fn(), findByID: vi.fn() };
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getPayloadClient).mockResolvedValue(client as unknown as Payload);
  client.auth.mockResolvedValue({ user: null });
  client.find.mockImplementation(async ({ draft }: { draft: boolean }) => ({
    docs: draft ? [{ id: 1 }] : [],
  }));
  client.findByID.mockResolvedValue({
    id: 1,
    title: { ru: 'Письмо', uk: 'Лист' },
    slug: { ru: 'pismo', uk: 'lyst' },
    body: { ru: lexicalText('Текст'), uk: lexicalText('Текст') },
    status: 'draft',
    createdAt: '2026-12-03T10:00:00Z',
    updatedAt: '2026-12-03T10:00:00Z',
  });
});

describe('editorial Page previews', () => {
  it('accepts Payload empty localized blocks without accepting a nonlocalized block list', () => {
    const snapshot = {
      id: 1,
      title: { ru: 'Письмо' },
      slug: { ru: 'pismo' },
      body: { ru: lexicalText('Слова для тихого вечера.') },
      status: 'published',
      layout: [],
      createdAt: '2026-12-03T10:00:00Z',
      updatedAt: '2026-12-03T10:00:00Z',
    };
    expect(resolvePageSnapshot(snapshot, 'uk')).toMatchObject({
      sourceLocale: 'ru',
      page: { title: 'Письмо' },
      layout: [],
    });
    expect(
      resolvePageSnapshot(
        {
          ...snapshot,
          layout: [{ blockType: 'callout', title: 'Письмо' }],
        },
        'uk',
      ),
    ).toBeNull();
  });

  it('keeps ordinary server reads published-only without requiring a Next request', async () => {
    expect(await getPublicPage('pismo', 'ru')).toBeNull();
    expect(client.auth).not.toHaveBeenCalled();
    expect(client.find).toHaveBeenCalledWith(
      expect.objectContaining({ draft: false, overrideAccess: false }),
    );
  });
  it.each([null, { id: 2, roles: ['fan'] }])(
    'ignores a preview marker for an unauthorized identity',
    async (user) => {
      client.auth.mockResolvedValue({ user });
      expect(
        await getPublicPage('pismo', 'ru', new Headers({ 'x-content-preview': '1' })),
      ).toBeNull();
      expect(client.find).toHaveBeenCalledWith(expect.objectContaining({ draft: false }));
    },
  );
  it('renders the saved draft and translated sibling slug only for a staff session', async () => {
    client.auth.mockResolvedValue({ user: { id: 1, roles: ['artist'] } });
    const result = await getPublicPage('pismo', 'ru', new Headers({ 'x-content-preview': '1' }));
    expect(result).toMatchObject({
      page: { title: 'Письмо', status: 'draft' },
      alternates: { ru: '/pages/pismo', uk: '/pages/lyst' },
    });
    expect(client.findByID).toHaveBeenCalledWith(
      expect.objectContaining({
        draft: true,
        overrideAccess: false,
        user: { id: 1, roles: ['artist'] },
      }),
    );
  });
});

import { describe, expect, it, vi } from 'vitest';

import { missingRussianFields } from '@/modules/content/copy';
import { getPublicPage, resolvePageSnapshot } from '@/modules/content/service';
import { pageWriteSchema, slugSchema } from '@/modules/content/validation';
import { preferenceSchema } from '@/modules/identity/preferences';

const payload = vi.hoisted(() => ({ find: vi.fn(), findByID: vi.fn() }));
vi.mock('@/lib/payload', () => ({ getPayloadClient: () => payload }));

const body = {
  root: { type: 'root', children: [], direction: null, format: '', indent: 0, version: 1 },
};
const snapshot = {
  id: 1,
  title: { ru: 'Письмо', uk: 'Лист' },
  slug: { ru: 'pismo', uk: 'lyst' },
  body: { ru: body, uk: body },
  status: 'published',
  createdAt: '2026-11-29T00:00:00Z',
  updatedAt: '2026-11-29T00:00:00Z',
};

describe('localized editorial content', () => {
  it('resolves page fallback before populating only localized course metadata for its layout', async () => {
    payload.find.mockResolvedValue({ docs: [{ id: snapshot.id }] });
    payload.findByID
      .mockResolvedValueOnce({
        ...snapshot,
        body: { ru: body },
        layout: { ru: [{ blockType: 'courseCTA', course: 43 }] },
      })
      .mockResolvedValueOnce({
        layout: [
          {
            blockType: 'courseCTA',
            course: { id: 43, title: 'Голос', slug: 'golos', minLevel: 0 },
          },
        ],
      });
    const page = await getPublicPage('pismo', 'uk');
    expect(page).toMatchObject({
      sourceLocale: 'ru',
      layout: [{ reference: { id: 43, title: 'Голос', slug: 'golos', minLevel: 0 } }],
    });
    expect(payload.findByID).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ locale: 'all', depth: 0, overrideAccess: false }),
    );
    expect(payload.findByID).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        locale: 'ru',
        depth: 2,
        overrideAccess: false,
        fallbackLocale: false,
        select: { layout: true },
        populate: { courses: { title: true, slug: true, minLevel: true } },
      }),
    );
  });
  it('selects a coherent requested translation with sibling slugs', () => {
    expect(resolvePageSnapshot(snapshot, 'uk')).toMatchObject({
      sourceLocale: 'uk',
      page: { title: 'Лист', slug: 'lyst' },
      alternates: { ru: '/pages/pismo', uk: '/pages/lyst' },
    });
  });
  it('falls back to the other language when the requested text is incomplete', () => {
    const result = resolvePageSnapshot({ ...snapshot, body: { ru: body } }, 'uk');
    expect(result).toMatchObject({ sourceLocale: 'ru', page: { title: 'Письмо', slug: 'pismo' } });
  });
  it('selects and sanitizes the same language for page-builder blocks', () => {
    const result = resolvePageSnapshot(
      {
        ...snapshot,
        layout: {
          ru: [{ blockType: 'hero', title: 'Песня' }],
          uk: [{ blockType: 'hero', title: 'Пісня', secret: 'private' }],
        },
      },
      'uk',
    );
    expect(result?.layout).toEqual([{ blockType: 'hero', title: 'Пісня', image: undefined }]);
  });
  it('never exposes drafts, invalid data or completely empty documents', () => {
    expect(resolvePageSnapshot({ ...snapshot, status: 'draft' }, 'ru')).toBeNull();
    expect(resolvePageSnapshot(null, 'ru')).toBeNull();
    expect(resolvePageSnapshot({ ...snapshot, title: {} }, 'ru')).toBeNull();
  });
  it('copies only missing fields, preserving every existing Ukrainian field', () => {
    expect(
      missingRussianFields(
        {
          title: { ru: 'Письмо', uk: 'Лист' },
          body: { ru: body },
          seoTitle: { ru: 'Название', uk: '' },
          slug: { uk: 'lyst' },
        },
        ['title', 'body', 'seoTitle', 'slug'],
      ),
    ).toEqual({ body, seoTitle: 'Название' });
    expect(missingRussianFields(null, ['title'])).toEqual({});
  });
  it.each(['hello/world', 'hello world', '-hello', 'hello-', '<script>', 'hello?x=1'])(
    'rejects unsafe slug %s',
    (slug) => {
      expect(slugSchema.safeParse(slug).success).toBe(false);
    },
  );
  it.each(['спільнота', 'моя-музыка', 'our-music-2'])('accepts localized slug %s', (slug) => {
    expect(slugSchema.safeParse(slug).success).toBe(true);
  });
  it('validates localized fields and structured rich text on every write', () => {
    expect(
      pageWriteSchema.safeParse({ title: { ru: 'Письмо', uk: 'Лист' }, slug: 'pismo', body })
        .success,
    ).toBe(true);
    expect(pageWriteSchema.safeParse({ body: '<script>alert(1)</script>' }).success).toBe(false);
    expect(pageWriteSchema.safeParse({ title: '', status: 'private' }).success).toBe(false);
  });
  it('accepts only supported locale and manually selected currency preferences', () => {
    expect(preferenceSchema.safeParse({ locale: 'uk', currency: 'UAH' }).success).toBe(true);
    expect(preferenceSchema.safeParse({ locale: 'ua' }).success).toBe(false);
    expect(preferenceSchema.safeParse({ locale: 'ru', currency: 'USD' }).success).toBe(false);
  });
});

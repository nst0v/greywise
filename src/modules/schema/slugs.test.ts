import { describe, expect, it, vi } from 'vitest';

import { prepareSlug, transliterateSlug } from './slugs';

import type { CollectionBeforeValidateHook } from 'payload';

const args = (
  data: Record<string, unknown>,
  locale: 'ru' | 'uk',
  originalDoc?: Record<string, unknown>,
) =>
  ({
    data,
    originalDoc,
    collection: { slug: 'postCategories' },
    req: {
      locale,
      i18n: { language: locale },
      payload: { find: vi.fn().mockResolvedValue({ totalDocs: 0 }) },
    },
  }) as unknown as Parameters<CollectionBeforeValidateHook>[0];

describe('schema localized slug preparation', () => {
  it('distinguishes Ukrainian г/и from Russian while retaining ґ and all Ukrainian vowels', () => {
    expect(transliterateSlug('Голос і ґанок, її єдина мить', 'uk')).toBe(
      'holos-i-ganok-yiyi-yedyna-myt',
    );
    expect(transliterateSlug('Голос и тихий вечер', 'ru')).toBe('golos-i-tikhiy-vecher');
  });
  it('generates Ukrainian addresses for a missing locale while preserving existing paths on title edits', async () => {
    expect(
      await prepareSlug(args({ title: 'Її єдина ґава' }, 'uk', { id: 3, slug: null })),
    ).toMatchObject({ slug: 'yiyi-yedyna-gava' });
    expect(
      await prepareSlug(args({ title: 'Новое название' }, 'ru', { id: 3, slug: 'pervaya-pesnya' })),
    ).toMatchObject({ slug: 'pervaya-pesnya' });
  });
  it('allows valid explicit Cyrillic addresses for existing compatibility routes', async () => {
    expect(await prepareSlug(args({ title: 'Письмо', slug: 'письмо-домой' }, 'ru'))).toMatchObject({
      slug: 'письмо-домой',
    });
  });
  it.each(['../admin', 'two words', 'a--b', 'a'.repeat(161)])(
    'rejects unusable explicit addresses before database lookup',
    async (slug) => {
      const input = args({ title: 'Пауза', slug }, 'ru');
      await expect(prepareSlug(input)).rejects.toMatchObject({ status: 400 });
      expect(input.req.payload.find).not.toHaveBeenCalled();
    },
  );
  it('checks uniqueness in exactly the active locale without falling back', async () => {
    const input = args({ title: 'Лист', slug: 'lyst' }, 'uk', { id: 7 });
    await prepareSlug(input);
    expect(input.req.payload.find).toHaveBeenCalledWith(
      expect.objectContaining({
        locale: 'uk',
        fallbackLocale: false,
        where: { and: [{ slug: { equals: 'lyst' } }, { id: { not_equals: 7 } }] },
      }),
    );
  });
});

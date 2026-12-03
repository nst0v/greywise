import { describe, expect, it, vi } from 'vitest';

import { enforceBilingualPublication, missingLocalizedFields } from './editorial-policy';

import type { CollectionBeforeChangeHook, Field } from 'payload';

const fields: Field[] = [
  { name: 'title', type: 'text', localized: true },
  { name: 'url', type: 'text' },
  { name: 'body', type: 'richText', localized: true },
  { name: 'rows', type: 'array', fields: [{ name: 'caption', type: 'text', localized: true }] },
];

describe('bilingual editorial policy', () => {
  it('requires translated text and nested captions without translating technical URLs', () => {
    expect(
      missingLocalizedFields(
        fields,
        { title: 'Песня', url: '/ru/music', rows: [{ caption: 'Свет' }] },
        { title: 'Пісня', rows: [{}] },
      ),
    ).toEqual(['rows.0.caption']);
    expect(missingLocalizedFields(fields, { title: 'Песня' }, { title: 'Пісня' })).toEqual([]);
  });
  it('does not count empty Lexical paragraphs as a translation', () => {
    const body = (text: string) => ({
      root: { children: [{ children: [{ type: 'text', text }] }] },
    });
    expect(missingLocalizedFields(fields, { body: body('Песня') }, { body: body('') })).toEqual([
      'body',
    ]);
  });
  const args = (data: Record<string, unknown>) =>
    ({
      data,
      collection: { slug: 'posts', fields },
      req: { locale: 'ru', i18n: { language: 'ru' }, payload: { findByID: vi.fn() } },
    }) as unknown as Parameters<CollectionBeforeChangeHook>[0];
  it('permits drafts and explicit single-language publishing', async () => {
    await expect(
      enforceBilingualPublication(args({ title: 'Песня', _status: 'draft' })),
    ).resolves.toMatchObject({ _status: 'draft' });
    await expect(
      enforceBilingualPublication(
        args({ title: 'Песня', _status: 'published', singleLanguage: true }),
      ),
    ).resolves.toMatchObject({ singleLanguage: true });
  });
  it('refuses publishing a new untranslated record', async () => {
    await expect(
      enforceBilingualPublication(args({ title: 'Песня', _status: 'published' })),
    ).rejects.toMatchObject({ status: 400 });
  });
});

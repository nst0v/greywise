import { describe, expect, it } from 'vitest';

import ru from '@/messages/ru.json';
import uk from '@/messages/uk.json';

import adminRu from '../../../messages/admin/ru.json';
import adminUk from '../../../messages/admin/uk.json';

import { validateCatalogs } from './catalog';

describe('message catalogs', () => {
  it('preserves the artist’s lowercase name in both locales', () => {
    expect(ru.site.name).toBe('greywiese');
    expect(uk.site.name).toBe('greywiese');
    expect(ru.site.title).toContain(ru.site.name);
    expect(uk.site.title).toContain(uk.site.name);
  });

  it('keeps shipped catalogs complete and Ukrainian text valid', () => {
    expect(validateCatalogs(ru, uk)).toEqual({ ok: true });
    expect(validateCatalogs(adminRu, adminUk)).toEqual({ ok: true });
  });

  it('identifies missing and unexpected translations', () => {
    expect(validateCatalogs({ nested: { title: 'Название' } }, { other: 'Інше' })).toEqual({
      ok: false,
      issues: ['Missing Ukrainian key: nested.title', 'Unexpected Ukrainian key: other'],
    });
  });

  it.each(['ы', 'э', 'ъ', 'ё', 'Ы', 'Э', 'Ъ', 'Ё'])('rejects %s in Ukrainian text', (letter) => {
    expect(validateCatalogs({ title: 'Текст' }, { title: letter })).toEqual({
      ok: false,
      issues: ['Invalid Ukrainian characters: title'],
    });
  });

  it.each([null, [], 2, true])('rejects invalid message values (%s)', (value) => {
    const result = validateCatalogs(value, value);
    expect(result.ok).toBe(false);
  });

  it('rejects empty strings and objects', () => {
    expect(validateCatalogs({ a: '', b: {} }, { a: ' ', b: {} }).ok).toBe(false);
  });
});

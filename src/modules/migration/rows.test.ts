import { describe, expect, it } from 'vitest';

import { preserveCourseRows, preserveImportedRows } from './rows';

import type { LegacyItem } from './source';

describe('migration shared row identity', () => {
  it('retains existing IDs and editorial fields while matching stable source keys', () => {
    expect(
      preserveImportedRows(
        [{ number: 2, title: 'Новый текст' }],
        [{ id: 'existing', number: 2, title: 'Старый текст', releaseDate: '2027-01-01' }],
        'number',
        'course:episodes',
      ),
    ).toEqual([{ id: 'existing', number: 2, title: 'Новый текст', releaseDate: '2027-01-01' }]);
  });
  it('reports ambiguous or removed source identities instead of silently deleting rows', () => {
    expect(() =>
      preserveImportedRows([{ number: 1 }, { number: 1 }], [], 'number', 'episodes'),
    ).toThrow('Ambiguous source');
    expect(() =>
      preserveImportedRows(
        [{ number: 1 }],
        [
          { id: 'a', number: 1 },
          { id: 'b', number: 1 },
        ],
        'number',
        'episodes',
      ),
    ).toThrow('Ambiguous existing');
    expect(() =>
      preserveImportedRows([{ number: 2 }], [{ id: 'existing', number: 1 }], 'number', 'episodes'),
    ).toThrow('editorial translations were preserved');
  });
  it('retains artist-added currencies and row IDs even after the visible Russian tariff name changes', () => {
    const source: LegacyItem['courseData'] = {
      tariffs: [
        {
          name: 'Свободный ритм',
          style: 'paper',
          status: 'available',
          features: [],
          prices: [{ currency: 'RUB', amount: 10000 }],
        },
      ],
    };
    const first = preserveCourseRows(source, undefined, 'course:1');
    const before = {
      tariffs: first?.tariffs?.map((row) => ({
        ...row,
        name: 'Авторское название',
        prices: [
          ...row.prices,
          { id: 'manual-price', currency: 'EUR', amount: 2000, vipAmount: 1800 },
        ],
      })),
    };
    const result = preserveCourseRows(source, before, 'course:1');
    expect(result?.tariffs?.[0]?.name).toBe('Свободный ритм');
    expect(result?.tariffs?.[0]?.prices).toMatchObject([
      { currency: 'RUB', amount: 10000 },
      { id: 'manual-price', currency: 'EUR', amount: 2000, vipAmount: 1800 },
    ]);
    expect(preserveCourseRows(undefined, before, 'course:1')).toBeUndefined();
    expect(preserveCourseRows({}, before, 'course:1')).toEqual({});
  });
});

import { describe, expect, it } from 'vitest';

import {
  coloredPin,
  encodeCells,
  pinCellLimit,
  pinChange,
  pinColors,
  pinDescriptionLimit,
  pinDirectoryPage,
  pinLookup,
  pinPage,
  roundPin,
} from './schema';

describe('fan map commands', () => {
  it('uses the preview grid even when the caller supplied a precise location', () => {
    const pin = { lat: -32.28, lng: 122.21 };
    const rounded = { lat: -32.5, lng: 122 };
    expect(roundPin(pin)).toEqual(rounded);
    expect(pinChange.parse({ pin })).toEqual({ pin: rounded });
    expect(roundPin(rounded)).toEqual(rounded);
    expect(roundPin({ lat: -0.02, lng: -0.1 })).toEqual({ lat: 0, lng: 0 });
  });

  it.each(pinColors)('keeps %s while rounding drafts and submitted pins', (color) => {
    const pin = { lat: 50.45, lng: 30.52, color };
    const rounded = { lat: 50.5, lng: 30.5, color };
    expect(coloredPin.parse(pin)).toEqual(rounded);
    expect(pinChange.parse({ pin })).toEqual({ pin: rounded });
  });

  it.each([null, { lat: -90, lng: 180 }, { lat: 90, lng: -180 }, { lat: 0, lng: 0 }])(
    'accepts removal and valid boundary points %o',
    (pin) => expect(pinChange.parse({ pin })).toEqual({ pin }),
  );

  it.each([
    {},
    { pin: null, userId: 5 },
    { pin: { lat: 2, lng: 3, nickname: 'test' } },
    { pin: { lat: 2, lng: 3, color: 'red', userId: 5 } },
    { pin: { lat: 2, lng: 3, color: 'green' } },
    { pin: { lat: 2, lng: 3, color: '#ff00ff' } },
    { pin: { lat: 2, lng: 3, color: null } },
    { pin: { lat: 90.01, lng: 0 } },
    { pin: { lat: 0, lng: -180.01 } },
    { pin: { lat: '2', lng: 3 } },
    { pin: { lat: NaN, lng: 0 } },
    { pin: { lat: 10, lng: Infinity } },
  ])('rejects invalid input and identity fields before rounding %o', (input) => {
    expect(pinChange.safeParse(input).success).toBe(false);
  });
});

describe('pin signature', () => {
  const pin = { lat: 50.5, lng: 30.5, color: 'blue' };
  const submission = { pin, showAuthor: false, description: 'Вітаю з Києва' };

  it('accepts a short optional message with explicit nickname visibility', () => {
    expect(pinDescriptionLimit).toBe(140);
    expect(pinChange.parse({ ...submission, description: '  Вітаю з Києва  ' })).toEqual(
      submission,
    );
    for (const description of ['', 'а'.repeat(pinDescriptionLimit)])
      expect(pinChange.parse({ ...submission, description, showAuthor: true })).toEqual({
        pin,
        description,
        showAuthor: true,
      });
  });

  it.each([
    { ...submission, nickname: 'guest' },
    { ...submission, showAuthor: 'false' },
    { ...submission, pin: null },
    { ...submission, description: 'а'.repeat(141) },
    { ...submission, description: 'а\u0000б' },
    { ...submission, description: 'abc\u202e' },
    { ...submission, description: '\u200d' },
    { pin, description: 'Без выбора' },
    { pin, showAuthor: true },
  ])('rejects unsafe or incomplete pin signatures %o', (data) => {
    expect(pinChange.safeParse(data).success).toBe(false);
  });

  it('keeps the public response free of identifiers and private attributes', () => {
    const item = { nickname: null, color: 'teal', description: '' };
    expect(pinPage.parse({ items: [item], hasMore: false }).items).toEqual([item]);
    for (const privateData of [
      { id: 1 },
      { email: 'member@example.invalid' },
      { showAuthor: false },
    ])
      expect(
        pinPage.safeParse({ items: [{ ...item, ...privateData }], hasMore: false }).success,
      ).toBe(false);
  });
});

describe('fan pin directory', () => {
  it('encodes both ends of a row and deduplicates repeated colors at the same place', () => {
    const first = { lat: -90, lng: -180 };
    const cells = [
      first,
      { lat: -90, lng: 180 },
      { lat: -89.5, lng: -180 },
      { lat: 50.5, lng: 30.5 },
      { lat: 90, lng: 180 },
    ];
    const encoded = encodeCells([...cells, first]);
    expect(encoded.split(',')).toHaveLength(cells.length);
    expect(pinLookup.parse({ cells: encoded + ',0' })).toEqual({ cells, page: 1 });
    expect(pinLookup.parse({ cells: 'all', page: '2' })).toEqual({ cells: 'all', page: 2 });
  });

  it('accepts a bounded cluster and rejects a larger one even with repeated ids', () => {
    const cells = Array.from({ length: pinCellLimit }, (_, i) => ({ lat: 90, lng: 180 - i / 2 }));
    const encoded = encodeCells(cells);
    expect(pinLookup.parse({ cells: encoded })).toEqual({ cells, page: 1 });
    expect(pinLookup.safeParse({ cells: encoded + ',0' }).success).toBe(false);
    expect(pinLookup.safeParse({ cells: '0,'.repeat(pinCellLimit) + '0' }).success).toBe(false);
  });

  it('accepts rounded place hints only and rejects identifying fields in directory rows', () => {
    const item = { lat: 50.5, lng: 30.5, nickname: null, color: 'blue', description: '' };
    expect(pinDirectoryPage.parse({ items: [item], hasMore: false }).items).toEqual([item]);
    for (const extra of [
      { userId: 1 },
      { email: 'private@example.invalid' },
      { lat: 50.45 },
      { lng: 30.52 },
    ])
      expect(
        pinDirectoryPage.safeParse({ items: [{ ...item, ...extra }], hasMore: false }).success,
      ).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';

import { coloredPin, pinChange, pinColors, roundPin } from './schema';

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

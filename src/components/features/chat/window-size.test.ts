import { afterEach, describe, expect, it, vi } from 'vitest';

import { readWindowSizes, resizeFrom, saveWindowSizes } from './window-size';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('floating chat size', () => {
  const desktop = { width: 320, height: 416 };
  const mobile = { width: 306, height: 348 };

  it('only moves the edge being held, even when the pointer drifts', () => {
    expect(resizeFrom(desktop, 'left', -65, 73)).toEqual({ width: 385, height: 416 });
    expect(resizeFrom(desktop, 'top', -65, 73)).toEqual({ width: 320, height: 343 });
    expect(resizeFrom(desktop, 'corner', -65, 73)).toEqual({ width: 385, height: 343 });
    expect(resizeFrom(desktop, 'corner', 640, 800)).toEqual({ width: 1, height: 1 });
  });

  it('restores phone and desktop choices separately, including reset', () => {
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key),
      setItem: (key: string, value: string) => values.set(key, value),
    });
    expect(readWindowSizes()).toEqual({});
    saveWindowSizes({ desktop, mobile });
    expect(readWindowSizes()).toEqual({ desktop, mobile });
    saveWindowSizes({ desktop: undefined, mobile });
    expect(readWindowSizes()).toEqual({ mobile });
  });

  it.each([
    'broken',
    'null',
    '{"desktop":{"width":-1,"height":3}}',
    '{"mobile":{"width":"90vw","height":3}}',
  ])('rejects invalid local settings %s', (value) => {
    vi.stubGlobal('localStorage', { getItem: () => value });
    expect(readWindowSizes()).toEqual({});
  });

  it('supports browsers blocking both reads and writes', () => {
    const deny = () => {
      throw new Error('denied');
    };
    vi.stubGlobal('localStorage', { getItem: deny, setItem: deny });
    expect(readWindowSizes()).toEqual({});
    expect(() => saveWindowSizes({ desktop })).not.toThrow();
  });
});

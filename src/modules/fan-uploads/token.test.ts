import { describe, expect, it } from 'vitest';

import { fanMediaUrl, validFanMediaUrl } from './token';

const now = Date.parse('2026-12-04T10:00:00Z');
const url = () => new URL(fanMediaUrl(7, '800', now), 'https://portal.invalid');

describe('fan media capability scope', () => {
  it('binds a ten-minute signature to the exact record and variant', () => {
    expect(validFanMediaUrl(7, '800', url(), now)).toBe(true);
    expect(validFanMediaUrl(8, '800', url(), now)).toBe(false);
    expect(validFanMediaUrl(7, 'original', url(), now)).toBe(false);
    expect(validFanMediaUrl(7, '800', url(), now + 600_000)).toBe(false);
    expect(validFanMediaUrl(7, '800', url(), now - 1000)).toBe(false);
  });
  it.each(['0', '-1', 'Infinity', '1.5', 'not-a-number'])('rejects invalid expiry %s', (expiry) => {
    const forged = url();
    forged.searchParams.set('expires', expiry);
    expect(validFanMediaUrl(7, '800', forged, now)).toBe(false);
  });
  it('rejects altered signatures without a timing comparison exception', () => {
    for (const signature of ['', 'a', 'a'.repeat(43), 'a'.repeat(200)]) {
      const forged = url();
      forged.searchParams.set('signature', signature);
      expect(validFanMediaUrl(7, '800', forged, now)).toBe(false);
    }
  });
});

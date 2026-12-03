import { describe, expect, it } from 'vitest';

import { decide } from './decide';

describe('content gate', () => {
  it('opens free content for everyone and requires a real entitlement for paid content', () => {
    expect(decide(null, 0)).toBe('open');
    expect(decide(null, 1)).toBe('teaser');
    expect(decide({ id: 1, level: 0, roles: ['vip'] }, 1)).toBe('upsell');
    expect(decide({ id: 1, level: 1 }, 2)).toBe('upsell');
    expect(decide({ id: 1, level: 2 }, 2)).toBe('granted');
    expect(decide({ id: 1, level: 9, deletedAt: new Date().toISOString() }, 2)).toBe('teaser');
  });
  it('fails closed for malformed levels and forged identities', () => {
    for (const minimum of [-1, NaN, 1.5, Infinity]) expect(decide(null, minimum)).toBe('teaser');
    expect(decide({ level: 9 }, 1)).toBe('teaser');
    expect(decide({ id: 1, level: Infinity }, 1)).toBe('teaser');
  });
});

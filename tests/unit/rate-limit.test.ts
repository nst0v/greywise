import { describe, expect, it } from 'vitest';

import { getRateLimitKey, interpretCounter, writeLimit } from '@/modules/security/rate-limit';

describe('write rate limit policy', () => {
  it('ignores forwarding headers unless the deployment explicitly trusts its proxy', () => {
    const attacker = new Headers({ 'x-forwarded-for': '203.0.113.9' });
    expect(getRateLimitKey(attacker, false)).toBe(getRateLimitKey(new Headers(), false));
    expect(getRateLimitKey(attacker, true)).not.toBe(getRateLimitKey(new Headers(), false));
    expect(getRateLimitKey(attacker, true)).not.toContain('203.0.113.9');
  });

  it('accepts IPv4 and IPv6 and rejects malformed proxy identities', () => {
    expect(getRateLimitKey(new Headers({ 'x-forwarded-for': '203.0.113.9, 10.0.0.1' }), true)).toBe(
      getRateLimitKey(new Headers({ 'x-forwarded-for': '203.0.113.9' }), true),
    );
    expect(getRateLimitKey(new Headers({ 'x-forwarded-for': '2001:db8::1' }), true)).not.toBe(
      getRateLimitKey(new Headers(), true),
    );
    expect(getRateLimitKey(new Headers({ 'x-forwarded-for': 'garbage' }), true)).toBe(
      getRateLimitKey(new Headers(), true),
    );
  });

  it('permits the exact request allowance and rounds the retry interval upward', () => {
    expect(interpretCounter([writeLimit.requests, 2_001])).toEqual({ allowed: true });
    expect(interpretCounter([writeLimit.requests + 1, 2_001])).toEqual({
      allowed: false,
      retryAfterSeconds: 3,
    });
    expect(interpretCounter([writeLimit.requests + 1, 0])).toEqual({
      allowed: false,
      retryAfterSeconds: 1,
    });
  });

  it.each([[0, 100], [1, -1], ['invalid', 100], [1]])(
    'fails closed on malformed Redis results %s',
    (...result) => {
      expect(() => interpretCounter(result)).toThrow();
    },
  );
});

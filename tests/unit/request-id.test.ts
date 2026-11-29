import { describe, expect, it } from 'vitest';

import { getRequestId } from '@/lib/logger';

describe('request IDs', () => {
  it('preserves a bounded, safe upstream correlation identifier', () => {
    expect(getRequestId(new Headers({ 'x-request-id': 'edge_123-abc' }))).toBe('edge_123-abc');
  });

  it.each([undefined, 'x'.repeat(129), 'spaces are unsafe'])('replaces invalid ID %s', (value) => {
    const headers = new Headers();
    if (value) headers.set('x-request-id', value);
    expect(getRequestId(headers)).toMatch(/^[0-9a-f-]{36}$/u);
  });
});

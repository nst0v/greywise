import { describe, expect, it } from 'vitest';

import { shopInterestOwnership } from './lifecycle';

describe('shop interest account privacy', () => {
  it('exports and removes authenticated interests and earlier verified guest contact interests', () => {
    expect(
      shopInterestOwnership({
        id: 42,
        email: 'fan@example.invalid',
        _verified: true,
        telegramId: '12345',
      }),
    ).toEqual({
      or: [
        { user: { equals: 42 } },
        { email: { equals: 'fan@example.invalid' } },
        { telegramId: { equals: '12345' } },
      ],
    });
  });
  it('does not claim another guest email before account email verification', () => {
    expect(
      shopInterestOwnership({ id: 42, email: 'unverified@example.invalid', _verified: false }),
    ).toEqual({ or: [{ user: { equals: 42 } }] });
  });
});

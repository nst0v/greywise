import { expect, it } from 'vitest';

import { signAppealToken, verifyAppealToken } from './appeal-token';

it('bounds appeal links to one action, one fan, the secret and expiry', () => {
  const now = 100000000;
  const token = signAppealToken(8, 3, 'test-secret', 24, now);
  expect(verifyAppealToken(token, 'test-secret', 24, now)).toMatchObject({
    actionId: 8,
    userId: 3,
  });
  expect(verifyAppealToken(`${token}x`, 'test-secret', 24, now)).toBeNull();
  expect(verifyAppealToken(token, 'different-secret', 24, now)).toBeNull();
  expect(verifyAppealToken(token, 'test-secret', 24, now + 86400000)).toBeNull();
  expect(verifyAppealToken('x'.repeat(1025), 'test-secret', 24, now)).toBeNull();
});

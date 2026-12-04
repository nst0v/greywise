import { describe, expect, it } from 'vitest';

import { blockedAuthorConstraints, blocksUser, safetyIds } from './safety-policy';

import type { PayloadRequest } from 'payload';

describe('personal safety filters', () => {
  it('handles populated and unpopulated relationship IDs without exposing the target', () => {
    expect(safetyIds([3, { id: 8 }])).toEqual([3, 8]);
    expect(blocksUser({ blockedUsers: [3] }, 3)).toBe(true);
    expect(blocksUser({ blockedUsers: [] }, 3)).toBe(false);
  });
  it('excludes blocked authors from nested access queries and leaves anonymous reads intact', () => {
    expect(
      blockedAuthorConstraints({ user: { blockedUsers: [3] } } as PayloadRequest, 'thread.author'),
    ).toEqual([{ 'thread.author': { not_in: [3] } }]);
    expect(blockedAuthorConstraints({ user: null } as PayloadRequest)).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';

import { isPublishedMediaOwner, mediaRelationId, safeRange } from './policy';

describe('media request policy', () => {
  it('accepts a single bounded, open or suffix Range and rejects malformed or multiple ranges', () => {
    for (const range of ['bytes=0-1', 'bytes=100-', 'bytes=-20'])
      expect(safeRange(range)).toBe(range);
    for (const range of [
      'bytes=-',
      'bytes=5-1',
      'bytes=-0',
      'bytes=0-1,4-5',
      'bytes=1e2-200',
      'bytes=999999999999999999-',
    ])
      expect(safeRange(range)).toBe(false);
    expect(safeRange(null)).toBeUndefined();
  });
  it('rejects unpublished, scheduled and malformed documents', () => {
    expect(isPublishedMediaOwner({ _status: 'draft' })).toBe(false);
    expect(isPublishedMediaOwner({ _status: 'published', publishedAt: '2999-01-01' })).toBe(false);
    expect(isPublishedMediaOwner({ _status: 'published', publishedAt: 'invalid' })).toBe(false);
    expect(isPublishedMediaOwner({ _status: 'published' })).toBe(true);
    expect(mediaRelationId({ id: 8 })).toBe(8);
    expect(mediaRelationId(null)).toBeUndefined();
  });
});

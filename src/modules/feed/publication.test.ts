import { describe, expect, it } from 'vitest';

import { datePublishedPost } from './publication';

function apply(data: Record<string, unknown>, originalDoc?: Record<string, unknown>) {
  return datePublishedPost({ data, originalDoc } as Parameters<typeof datePublishedPost>[0]);
}

describe('post publication date', () => {
  it('dates the first publication but leaves autosaved drafts alone', () => {
    expect(apply({ _status: 'draft' })).toEqual({ _status: 'draft' });
    expect(apply({ _status: 'published' }, { _status: 'draft' })).toMatchObject({
      publishedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/u),
    });
  });
  it('respects scheduled dates and keeps the date when editing a live post', () => {
    const publishedAt = '2027-01-03T09:00:00.000Z';
    expect(apply({ _status: 'published', publishedAt })).toMatchObject({ publishedAt });
    expect(apply({ _status: 'published' }, { publishedAt })).toMatchObject({ publishedAt });
  });
});

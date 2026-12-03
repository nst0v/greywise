import { describe, expect, it } from 'vitest';

import { cursorWhere, decodeCursor, encodeCursor } from './cursor';
import { forumReadSchemas } from './read-schema';

describe('forum cursors and read boundaries', () => {
  it('round trips ordering values and rejects reuse in another feed', () => {
    const encoded = encodeCursor('new:ru', [true, '2026-12-03T10:00:00Z', 42]);
    expect(decodeCursor(encoded, 'new:ru', 3)).toEqual([true, '2026-12-03T10:00:00Z', 42]);
    expect(() => decodeCursor(encoded, 'hot:ru', 3)).toThrow('validation');
    expect(() => decodeCursor('garbage', 'new:ru', 3)).toThrow('validation');
    expect(() => decodeCursor(encoded, 'new:ru', 2)).toThrow('validation');
  });
  it('uses lexicographic predicates with an id tie breaker', () => {
    expect(() => cursorWhere([{ field: 'createdAt', descending: true }], ['bad-date'])).toThrow(
      'validation',
    );
    expect(() => cursorWhere([{ field: 'isPinned', descending: true }], ['yes'])).toThrow(
      'validation',
    );
    expect(() => decodeCursor(encodeCursor('id', [true]), 'id', 1)).toThrow('validation');
    expect(
      cursorWhere(
        [
          { field: 'isPinned', descending: true },
          { field: 'id', descending: true },
        ],
        [true, 42],
      ),
    ).toEqual({
      or: [
        { and: [{ isPinned: { less_than: true } }] },
        { and: [{ isPinned: { equals: true } }, { id: { less_than: 42 } }] },
      ],
    });
  });
  it('defaults the language filter off and rejects invalid search/id values', () => {
    expect(forumReadSchemas.threads.parse({})).toEqual({ locale: 'ru', filter: 'new' });
    expect(forumReadSchemas.thread.safeParse({ id: '1e999' }).success).toBe(false);
    expect(forumReadSchemas.search.safeParse({ q: 'x' }).success).toBe(false);
    expect(forumReadSchemas.activity.safeParse({ thread: 1, since: 'yesterday' }).success).toBe(
      false,
    );
  });
});

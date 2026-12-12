import { describe, expect, it } from 'vitest';

import { isAvailable, isOpen, pickInput, pollIdSchema, summarize, voteInput } from './model';

const now = Date.parse('2030-01-02T10:00:00Z');
const poll = {
  title: 'Какой ролик снять?',
  _status: 'published' as const,
  endsAt: '2030-01-02T10:00:00Z',
  options: [
    { id: 'one', label: 'Влог' },
    { id: 'two', label: 'Прогулка' },
  ],
};

describe('poll visibility and tallies', () => {
  it('keeps an ended poll readable but stops accepting votes exactly on time', () => {
    expect(isAvailable(poll, now)).toBe(true);
    expect(isOpen(poll.endsAt, now - 1)).toBe(true);
    expect(isOpen(poll.endsAt, now)).toBe(false);
    expect(isOpen('invalid', now)).toBe(false);
  });
  it('removes unavailable, untranslated and malformed polls', () => {
    for (const change of [
      { _status: 'draft' as const },
      { deletedAt: poll.endsAt },
      { publishedAt: new Date(now + 1).toISOString() },
      { title: '' },
      { options: [{ label: 'A' }] },
      { options: [{ label: 'A', id: 'one' }, { label: 'B' }] },
    ])
      expect(isAvailable({ ...poll, ...change }, now)).toBe(false);
  });
  it('accepts a single selection without allowing privilege injection', () => {
    const input = { pollId: 1, optionId: '0123-ab', locale: 'ru' };
    expect(voteInput.safeParse(input).success).toBe(true);
    expect(voteInput.safeParse({ ...input, user: 2 }).success).toBe(false);
    expect(voteInput.safeParse({ ...input, optionId: '../1' }).success).toBe(false);
    expect(pickInput.safeParse({ id: 1, selected: true, status: 'approved' }).success).toBe(false);
    for (const value of ['0001', '1e2', '-1', '1.2', '2147483648'])
      expect(pollIdSchema.safeParse(value).success).toBe(false);
  });
  it('keeps ties and empty results neutral even for a voter', () => {
    expect(summarize(poll, []).winnerId).toBeNull();
    expect(
      summarize(poll, [
        { optionId: 'one', votes: 7, selected: true },
        { optionId: 'two', votes: 7, selected: false },
      ]),
    ).toMatchObject({ winnerId: null, selected: 'one' });
  });
  it('maps public percentages and the current vote, including an empty poll', () => {
    expect(summarize(poll, []).options.map((entry) => entry.percent)).toEqual([0, 0]);
    const result = summarize(poll, [
      { optionId: 'two', votes: 1, selected: true },
      { optionId: 'one', votes: 2, selected: false },
    ]);
    expect(result.total).toBe(3);
    expect(result.winnerId).toBe('one');
    expect(result.selected).toBe('two');
    expect(result.options.map((entry) => entry.percent)).toEqual([67, 33]);
  });
});

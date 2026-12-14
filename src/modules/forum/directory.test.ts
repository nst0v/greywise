import { expect, it } from 'vitest';

import { directoryQuery, directorySelection } from './directory';

it('restores public sort and language when switching sections without carrying a composer', () => {
  const selection = directorySelection(
    new URLSearchParams('filter=hot&language=uk&compose=1'),
    false,
  );
  expect(directoryQuery(selection.filter, selection.language)).toBe('?filter=hot&language=uk');
});

it('offers private views only to members', () => {
  const query = new URLSearchParams('filter=followed');
  const guest = directorySelection(query, false);
  expect(guest.choices).not.toContain('mine');
  expect(guest.choices).not.toContain('followed');
  expect(guest.filter).toBe('new');
  expect(directorySelection(query, true).filter).toBe('followed');
});

it('falls back to the default view for unknown values', () => {
  const selection = directorySelection(new URLSearchParams('filter=unknown&language=bad'), true);
  expect(directoryQuery(selection.filter, selection.language)).toBe('');
});

it('carries the source section into a thread without adding it to the return link', () => {
  const opening = directoryQuery('hot', 'uk', 'news');
  expect(opening).toBe('?filter=hot&language=uk&section=news');
  const view = directorySelection(new URLSearchParams(opening), false);
  expect(directoryQuery(view.filter, view.language)).toBe('?filter=hot&language=uk');
  expect(directoryQuery('new', '')).toBe('');
});

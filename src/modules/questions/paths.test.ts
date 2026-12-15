import { expect, it } from 'vitest';

import { pageSchema } from '@/modules/polls/model';

import { pollsHref, questionsHref } from './paths';

it('keeps the active question filter and poll page independent', () => {
  expect(questionsHref('ru', { tab: 'answered', page: 3 })).toBe(
    '/ru/questions?tab=answered&page=3',
  );
  expect(pollsHref('ru', true, 2, 'answered')).toBe('/ru/questions?tab=answered&page=2#polls');
  expect(pollsHref('uk', true, 1, 'mine')).toBe('/uk/questions?tab=mine#polls');
  expect(questionsHref('uk', { section: 'ask' })).toBe('/uk/questions#ask');
});

it('links to the standalone archive only if questions are disabled', () => {
  expect(pollsHref('uk', false, 2)).toBe('/uk/polls?page=2');
  expect(pollsHref('ru', false)).toBe('/ru/polls');
  expect(pollsHref('uk', true, 2)).toBe('/uk/questions?page=2#polls');
  for (const raw of ['0', '10001', '2#other', '3&tab=saved', undefined]) {
    expect(pollsHref('ru', true, pageSchema.parse(raw))).toBe('/ru/questions#polls');
  }
});

import { expect, it } from 'vitest';

import { questionCountdown, quotaRefreshDelay } from './countdown';

const next = '2026-12-16T06:19:00.000Z';
const deadline = Date.parse(next);

it.each([
  [86400000, '24:00:00'],
  [3600001, '01:00:01'],
  [61500, '00:01:02'],
  [1, '00:00:01'],
  [0, '00:00:00'],
  [-5000, '00:00:00'],
] as const)('shows the remaining time at %i ms', (remaining, expected) => {
  expect(questionCountdown(next, deadline - remaining)).toBe(expected);
});

it('refreshes just after the deadline, backs off for stale slots and leaves guests alone', () => {
  expect(quotaRefreshDelay(null, deadline)).toBe(false);
  expect(quotaRefreshDelay(undefined, deadline)).toBe(false);
  expect(quotaRefreshDelay(next, deadline - 120)).toBe(370);
  expect(quotaRefreshDelay(next, deadline + 1500)).toBe(5000);
});

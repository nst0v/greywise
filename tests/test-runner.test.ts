import { expect, it } from 'vitest';

import { testArguments } from '../scripts/test-arguments.mjs';

it('runs all tests with coverage, or the requested schema files without global coverage thresholds', () => {
  expect(testArguments([])).toEqual(['run', '--coverage']);
  expect(testArguments(['--filter', 'schema'])).toEqual(['run', 'schema']);
  expect(() => testArguments(['--filter'])).toThrow('--filter requires');
});

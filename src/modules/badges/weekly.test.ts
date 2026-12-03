import { expect, it } from 'vitest';

import { previousUtcWeek } from './weekly';

it('uses the previous completed Monday to Monday UTC week at boundaries', () => {
  expect(previousUtcWeek(new Date('2026-12-07T00:00:00.000Z'))).toEqual({
    start: '2026-11-30T00:00:00.000Z',
    end: '2026-12-07T00:00:00.000Z',
  });
  expect(previousUtcWeek(new Date('2026-12-06T23:59:59.999Z'))).toEqual({
    start: '2026-11-23T00:00:00.000Z',
    end: '2026-11-30T00:00:00.000Z',
  });
  expect(previousUtcWeek(new Date('2027-01-01T04:30:00+03:00'))).toEqual({
    start: '2026-12-21T00:00:00.000Z',
    end: '2026-12-28T00:00:00.000Z',
  });
});

import { describe, expect, it } from 'vitest';

import { birthDays, birthMonths, birthYears } from './birth-date';

describe('birthday picker', () => {
  it('uses the year when the age threshold can first be met down to the oldest valid year', () => {
    const years = birthYears(new Date('2026-01-01T00:00:00Z'));
    expect(years[0]?.value).toBe('2010');
    expect(years.at(-1)?.value).toBe('1900');
  });
  it('displays the month as it is written in a date and submits its ISO number', () => {
    expect(birthMonths('ru')[1]).toEqual({ value: '02', label: 'февраля' });
    expect(birthMonths('uk')[1]).toEqual({ value: '02', label: 'лютого' });
  });
  it.each([
    ['', '', 31],
    ['02', '', 29],
    ['02', '1900', 28],
    ['02', '2000', 29],
    ['02', '2001', 28],
    ['04', '2000', 30],
  ] as const)('offers valid days for %s / %s', (month, year, expected) => {
    expect(birthDays(month, year).filter((day) => !day.disabled)).toHaveLength(expected);
  });
});

import { describe, expect, it } from 'vitest';

import { interestDestination, readVisitState, recordVisit, tourRoutes, tourStep } from './visits';

describe('presentation preferences', () => {
  it('counts visits after thirty minutes, not after each page or reload', () => {
    const first = recordVisit(readVisitState(null), 1_000_000);
    expect(first.visits).toBe(1);
    const reload = recordVisit(first, 1_001_000);
    expect(reload.visits).toBe(1);
    expect(recordVisit(reload, 2_801_000).visits).toBe(2);
    expect(recordVisit(first, 999_000).visits).toBe(1);
  });

  it('rejects broken storage and retains only known, distinct interests', () => {
    expect(readVisitState('{broken').visits).toBe(0);
    expect(readVisitState('42').welcomed).toBe(false);
    const parsed = readVisitState(
      JSON.stringify({ visits: -2, interests: ['music', 'music', {}, 'unknown'], welcomed: 'yes' }),
    );
    expect(parsed.interests).toEqual(['music']);
    expect(parsed.visits).toBe(0);
    expect(parsed.welcomed).toBe(false);
    expect(interestDestination(parsed.interests)).toBe('/music');
    expect(interestDestination([])).toBe('/fans');
  });

  it('has exactly five bounded stops and rejects invalid query values', () => {
    expect(tourRoutes).toHaveLength(5);
    expect(tourStep('1')).toBe(0);
    expect(tourStep('5')).toBe(4);
    for (const value of [null, '', '0', '6', '1.0', '01', '-1', 'Infinity'])
      expect(tourStep(value)).toBeNull();
  });
});

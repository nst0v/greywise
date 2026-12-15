import { describe, expect, it } from 'vitest';

import { scrollStep, wheelTarget } from './scroll';

describe('wheel scrolling', () => {
  it('accumulates quick ticks and reverses from the visible position', () => {
    expect(wheelTarget(160, 200, 100, 800)).toBe(300);
    expect(wheelTarget(160, 200, -100, 800)).toBe(60);
    expect(wheelTarget(160, 100, 100, 800)).toBe(260);
  });

  it('stops at either edge without storing excess distance', () => {
    expect(wheelTarget(50, 20, -100, 800)).toBe(0);
    expect(wheelTarget(650, 780, 100, 800)).toBe(800);
    expect(wheelTarget(0, 0, 120, 0)).toBe(0);
  });

  it('gives the same position for the same elapsed time across frame rates', () => {
    expect(scrollStep(0, 100, -1)).toBe(0);
    const halfway = scrollStep(0, 100, 60);
    expect(scrollStep(halfway, 100, 60)).toBeCloseTo(scrollStep(0, 100, 120));
    expect(scrollStep(0, 100, 120)).toBeCloseTo(95, 1);
    expect(scrollStep(100, 0, 200)).toBe(0);
    expect(scrollStep(0, 120, 200)).toBe(120);
  });
});

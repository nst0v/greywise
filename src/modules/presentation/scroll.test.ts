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

  const start = { position: 0, velocity: 0 };

  it('preserves motion across frame rates and settles at the exact target', () => {
    expect(scrollStep(start, 100, -1)).toEqual(start);
    const halfway = scrollStep(start, 100, 60);
    const split = scrollStep(halfway, 100, 60);
    const single = scrollStep(start, 100, 120);
    expect(split.position).toBeCloseTo(single.position, 8);
    expect(split.velocity).toBeCloseTo(single.velocity, 8);
    expect(scrollStep(start, 120, 500)).toEqual({ position: 120, velocity: 0 });
  });

  it.each([60, 120])('keeps evenly spaced wheel ticks moving steadily at %i Hz', (hz) => {
    let motion = start;
    let target = 0;
    const steps: number[] = [];
    for (let tick = 0; tick < 9; tick++) {
      target = wheelTarget(motion.position, target, 120, 2000);
      for (let frame = 0; frame < hz / 10; frame++) {
        const next = scrollStep(motion, target, 1000 / hz);
        if (tick >= 3) steps.push(next.position - motion.position);
        motion = next;
      }
    }
    expect(Math.min(...steps)).toBeGreaterThan(0);
    expect(Math.max(...steps) / Math.min(...steps)).toBeLessThan(1.6);
    expect(scrollStep(motion, target, 600).position).toBe(1080);
  });

  it('turns immediately without overshooting or bouncing back', () => {
    const down = scrollStep(start, 120, 60);
    const up = scrollStep(down, 0, 16);
    expect(up.position).toBeLessThan(down.position);
    expect(up.velocity).toBeLessThan(0);
    expect(scrollStep(up, 0, 600)).toEqual(start);
    expect(scrollStep(down, down.position + 1, 16)).toEqual({
      position: down.position + 1,
      velocity: 0,
    });
  });
});

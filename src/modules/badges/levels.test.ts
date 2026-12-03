import { describe, expect, it } from 'vitest';

import { getLevel } from './levels';

describe('fan levels', () => {
  it.each([
    [0, 1, 100, 0],
    [100, 2, 500, 0],
    [300, 2, 500, 0.5],
    [500, 3, 2000, 0],
    [2000, 4, null, 1],
    [-1, 1, 100, 0],
  ])('projects %s XP', (xp, level, next, progress) => {
    expect(getLevel(xp ?? 0)).toMatchObject({ level, next, progress });
  });
});

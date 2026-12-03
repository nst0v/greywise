import { afterEach, describe, expect, it, vi } from 'vitest';

import * as features from '@/config/features';

import { preferredHomeRoutes } from './preferences';

afterEach(() => vi.restoreAllMocks());
describe('onboarding interests on the home feed', () => {
  it('keeps selected interests in order without duplicate or unknown sections', () => {
    expect(preferredHomeRoutes(['concerts', 'music', 'concerts', 'unknown', 'fanArt'])).toEqual([
      'events',
      'music',
      'gallery',
    ]);
    expect(preferredHomeRoutes([])).toEqual([]);
  });
  it('hides disabled sections from personalized recommendations', () => {
    vi.spyOn(features, 'isEnabled').mockImplementation((feature) => feature !== 'forum');
    expect(preferredHomeRoutes(['discussions', 'merch'])).toEqual(['shop']);
  });
});

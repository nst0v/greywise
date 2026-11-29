import { describe, expect, it } from 'vitest';

import { features, isEnabled, type Feature } from './features';

describe('foundation feature flags', () => {
  it('declares every planned product flag', () => {
    expect(Object.keys(features)).toEqual([
      'shop',
      'forum',
      'fanUploads',
      'vip',
      'adsPage',
      'contests',
      'giftSubscriptions',
      'realtime',
      'courses',
      'blog',
      'demoTour',
    ]);
  });

  it.each(Object.keys(features) as Feature[])('keeps %s disabled', (feature) => {
    expect(isEnabled(feature)).toBe(false);
  });
});

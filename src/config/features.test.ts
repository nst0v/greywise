import { describe, expect, it } from 'vitest';

import { features, isEnabled, type Feature } from './features';

describe('portal skeleton feature flags', () => {
  it.each<Feature>([
    'music',
    'watch',
    'fans',
    'events',
    'account',
    'shop',
    'forum',
    'fanUploads',
    'vip',
    'adsPage',
    'contests',
    'courses',
    'blog',
  ])('exposes the empty %s section', (feature) => {
    expect(isEnabled(feature)).toBe(true);
  });

  it.each<Feature>(['shopCheckout', 'giftSubscriptions', 'realtime', 'demoTour', 'authVk'])(
    'keeps the unimplemented %s capability disabled',
    (feature) => {
      expect(isEnabled(feature)).toBe(false);
    },
  );

  it('only declares boolean flag values', () => {
    expect(Object.values(features).every((value) => typeof value === 'boolean')).toBe(true);
  });
});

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
    'chat',
    'polls',
    'questions',
    'demoTour',
  ])('enables the %s feature', (feature) => {
    expect(isEnabled(feature)).toBe(true);
  });

  it.each<Feature>(['shopCheckout', 'giftSubscriptions', 'realtime', 'authVk'])(
    'keeps the unimplemented %s capability disabled',
    (feature) => {
      expect(isEnabled(feature)).toBe(false);
    },
  );

  it('only declares boolean flag values', () => {
    expect(Object.values(features).every((value) => typeof value === 'boolean')).toBe(true);
  });
});

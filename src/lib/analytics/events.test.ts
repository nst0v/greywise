import { describe, expect, it } from 'vitest';

import { analyticsEvents } from './events';

describe('analytics event vocabulary', () => {
  it('keeps stable unique snake_case event names', () => {
    expect(new Set(analyticsEvents).size).toBe(analyticsEvents.length);
    expect(analyticsEvents.every((name) => /^[a-z]+(?:_[a-z]+)+$/u.test(name))).toBe(true);
  });

  it('defines an explicit success event for each portal journey', () => {
    expect(analyticsEvents).toEqual(
      expect.arrayContaining([
        'signup_completed',
        'vip_checkout_completed',
        'fan_video_uploaded',
        'course_checkout_completed',
        'player_navigation_continued',
        'report_resolved',
      ]),
    );
  });
});

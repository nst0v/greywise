import { describe, expect, it } from 'vitest';

import { notificationChannels, notificationTypes } from '@/modules/schema/community-constants';

import { defaultPreference } from './model';
import { deliveryDecision, inQuietHours, localDay, quietHoursEnd, validTimezone } from './policy';

const now = new Date('2026-12-04T20:30:00Z');
describe('notification policy', () => {
  it.each(notificationTypes)('%s has explicit defaults for every channel', (type) => {
    for (const channel of notificationChannels) {
      expect(typeof defaultPreference(type, channel)).toBe('boolean');
      expect(
        deliveryDecision({ type, channel, enabled: true, timezone: 'UTC', pushesToday: 0, now }),
      ).toBe('send');
      expect(
        deliveryDecision({ type, channel, enabled: false, timezone: 'UTC', pushesToday: 0, now }),
      ).toBe('disabled');
    }
  });
  it('uses the recipient timezone for midnight-spanning quiet hours', () => {
    expect(inQuietHours(now, 'Europe/Moscow', '22:00', '08:00')).toBe(true);
    expect(inQuietHours(now, 'Europe/London', '22:00', '08:00')).toBe(false);
    expect(quietHoursEnd(now, 'Europe/Moscow', '22:00', '08:00').toISOString()).toBe(
      '2026-12-05T05:00:00.000Z',
    );
    expect(inQuietHours(new Date('2026-12-04T19:00:00Z'), 'Europe/Moscow', '22:00', '08:00')).toBe(
      true,
    );
    expect(inQuietHours(new Date('2026-12-04T05:00:00Z'), 'Europe/Moscow', '22:00', '08:00')).toBe(
      false,
    );
  });
  it('handles daytime windows, disabled hours and DST changes', () => {
    expect(inQuietHours(now, 'UTC', '20:00', '21:00')).toBe(true);
    expect(inQuietHours(now, 'UTC', '20:00', '20:00')).toBe(false);
    expect(
      quietHoursEnd(
        new Date('2026-03-29T00:30:00Z'),
        'Europe/Berlin',
        '01:00',
        '04:00',
      ).toISOString(),
    ).toBe('2026-03-29T02:00:00.000Z');
    expect(validTimezone('bad/zone')).toBe('UTC');
  });
  it('caps three external nontransactional pushes while preserving inbox and transactional updates', () => {
    for (const channel of ['email', 'telegram'] as const) {
      expect(
        deliveryDecision({
          type: 'reply',
          channel,
          enabled: true,
          timezone: 'UTC',
          pushesToday: 3,
          now,
        }),
      ).toBe('cap');
      expect(
        deliveryDecision({ type: 'order', channel, timezone: 'UTC', pushesToday: 30, now }),
      ).toBe('send');
      expect(
        deliveryDecision({
          type: 'dunning',
          channel,
          timezone: 'UTC',
          pushesToday: 30,
          now,
          quietFrom: '20:00',
          quietTo: '08:00',
        }),
      ).toBe('quiet');
    }
    expect(
      deliveryDecision({
        type: 'reply',
        channel: 'inApp',
        timezone: 'UTC',
        pushesToday: 9,
        now,
        quietFrom: '20:00',
        quietTo: '08:00',
      }),
    ).toBe('send');
    expect(localDay(new Date('2026-12-04T23:30:00Z'), 'Europe/Moscow')).toBe('2026-12-05');
  });
});

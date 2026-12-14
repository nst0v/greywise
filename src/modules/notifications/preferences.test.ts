import { describe, expect, it } from 'vitest';

import { notificationChannels, notificationTypes } from '@/modules/schema/community-constants';

import { notificationPreferencesSchema } from './preferences';

const valid = () => ({
  quietFrom: '22:30',
  quietTo: '08:00',
  matrix: notificationTypes.flatMap((type) =>
    notificationChannels.map((channel) => ({ type, channel, enabled: true })),
  ),
});
describe('notification preference boundary', () => {
  it('accepts cross-midnight quiet hours with or without an explicit timezone', () => {
    expect(notificationPreferencesSchema.safeParse(valid()).success).toBe(true);
    expect(
      notificationPreferencesSchema.safeParse({ ...valid(), timezone: 'Europe/Kyiv' }).success,
    ).toBe(true);
    expect(
      notificationPreferencesSchema.safeParse({ ...valid(), quietFrom: '', quietTo: '' }).success,
    ).toBe(true);
  });
  it('rejects duplicate or missing cells, partial quiet hours, invalid clocks and zones', () => {
    const data = valid();
    const first = data.matrix[0];
    if (!first) throw new Error('Empty fixture matrix');
    for (const bad of [
      { ...data, matrix: data.matrix.slice(1) },
      { ...data, matrix: [...data.matrix.slice(1), first, first] },
      { ...data, quietTo: '' },
      { ...data, quietFrom: '25:01' },
      { ...data, timezone: 'Europe/NotAPlace' },
      { ...data, userId: 99 },
    ])
      expect(notificationPreferencesSchema.safeParse(bad).success).toBe(false);
  });
});

import { describe, expect, it, vi } from 'vitest';

import { notifyPublication, queueUniqueNotification, sameNotificationCity } from './producers';
import { digestWindow, queueEventReminders, queueWeeklyDigests } from './scheduled';

import type { Payload, PayloadRequest } from 'payload';

vi.mock('@/modules/badges/store', () => ({
  badgeTransaction: async (
    _payload: unknown,
    _id: number,
    run: (req: PayloadRequest) => Promise<void>,
  ) => run({} as PayloadRequest),
}));
vi.mock('payload', () => ({ createLocalReq: vi.fn(async (value: unknown) => value) }));

describe('notification sources and reminders', () => {
  it('matches a saved city independently of its Russian or Ukrainian spelling', () => {
    expect(sameNotificationCity('kyiv', 'Київ')).toBe(true);
    expect(sameNotificationCity('Киев', 'Київ')).toBe(true);
    expect(sameNotificationCity(' Berlin ', 'berlin')).toBe(true);
    expect(sameNotificationCity('', '')).toBe(false);
    expect(sameNotificationCity('kyiv', 'Львів')).toBe(false);
  });

  it('sends a digest at Monday nine in the recipient timezone, including DST', () => {
    expect(digestWindow(new Date('2026-03-30T06:10:00Z'), 'Europe/Kyiv')).toBe('2026-03-30');
    expect(digestWindow(new Date('2026-03-30T06:10:00Z'), 'Europe/Berlin')).toBeNull();
    expect(digestWindow(new Date('2026-12-07T07:10:00Z'), 'Europe/Kyiv')).toBe('2026-12-07');
  });

  it('deduplicates durable notifications and suppresses closed accounts', async () => {
    const create = vi.fn();
    const findByID = vi.fn().mockResolvedValue({ id: 8 });
    const count = vi
      .fn()
      .mockResolvedValueOnce({ totalDocs: 0 })
      .mockResolvedValue({ totalDocs: 1 });
    const payload = { findByID, count, create } as unknown as Payload;
    await queueUniqueNotification(payload, 8, 'video', 'source:1', { href: '/watch' });
    await queueUniqueNotification(payload, 8, 'video', 'source:1', { href: '/watch' });
    findByID.mockResolvedValue({ bannedAt: new Date().toISOString() });
    await queueUniqueNotification(payload, 8, 'video', 'source:2', { href: '/watch' });
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ dedupeKey: 'source:1', type: 'video' }),
      }),
    );
  });

  it('uses only readable published content in the recipient locale and city', async () => {
    const create = vi.fn();
    const users = [
      { id: 1, locale: 'ru', city: 'kyiv' },
      { id: 2, locale: 'uk', city: 'lviv' },
    ];
    const find = vi.fn(async ({ collection, locale }: { collection: string; locale?: string }) =>
      collection === 'users'
        ? { docs: users }
        : {
            docs: [
              {
                id: 20,
                title: 'event',
                city: 'Київ',
                slug: locale === 'ru' ? 'vstrecha' : 'zustrich',
              },
            ],
          },
    );
    const payload = {
      find,
      create,
      count: vi.fn().mockResolvedValue({ totalDocs: 0 }),
      findByID: vi.fn().mockResolvedValue({}),
    } as unknown as Payload;
    await notifyPublication(payload, { collection: 'events', id: 20 });
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'events',
        locale: 'uk',
        fallbackLocale: false,
        overrideAccess: false,
      }),
    );
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          user: 1,
          type: 'event',
          payload: expect.objectContaining({ href: '/ru/events/vstrecha' }),
        }),
      }),
    );
  });

  it('queues RSVP reminders only within the next24 hours and rechecks access', async () => {
    const create = vi.fn();
    const find = vi.fn(async ({ collection }: { collection: string }) =>
      collection === 'eventAttendance' ? { docs: [{ id: 9, user: 1, event: 20 }] } : { docs: [] },
    );
    const payload = {
      find,
      create,
      findByID: vi.fn().mockResolvedValue({ id: 1, locale: 'uk' }),
    } as unknown as Payload;
    await queueEventReminders(payload, new Date('2026-12-04T09:00:00Z'));
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          'event.startsAt': {
            greater_than: '2026-12-04T09:00:00.000Z',
            less_than_equal: '2026-12-05T09:00:00.000Z',
          },
        }),
      }),
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('batches a week of unread activity into one digest and skips empty weeks', async () => {
    const create = vi.fn();
    const count = vi
      .fn()
      .mockResolvedValueOnce({ totalDocs: 12 })
      .mockResolvedValueOnce({ totalDocs: 0 })
      .mockResolvedValue({ totalDocs: 0 });
    const payload = {
      find: vi.fn().mockResolvedValue({
        docs: [
          { id: 1, timezone: 'UTC' },
          { id: 2, timezone: 'UTC' },
        ],
      }),
      findByID: vi.fn().mockResolvedValue({}),
      count,
      create,
    } as unknown as Payload;
    await queueWeeklyDigests(payload, new Date('2026-12-07T09:00:00Z'));
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: 'digest',
          dedupeKey: 'digest:1:2026-12-07',
          payload: expect.objectContaining({ total: 12 }),
        }),
      }),
    );
  });
});

import { describe, expect, it, vi } from 'vitest';

import { previewAnnouncement, scheduleAnnouncement } from './announcements';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

const input = {
  ru: { title: 'Встретимся вечером', body: 'Новая песня уже здесь.' },
  uk: { title: 'Побачимось увечері', body: 'Нова пісня вже тут.' },
  startsAt: '2026-12-10T12:00:00.000Z',
  audience: 'all',
  channels: ['inApp'],
};
describe('artist announcement boundary', () => {
  it('previews each independently supplied language without fallback', () => {
    expect(previewAnnouncement(input)).toMatchObject({ ok: true, ru: input.ru, uk: input.uk });
  });
  it('rejects missing target, empty language, duplicate channels and Russian-only letters in Ukrainian', () => {
    for (const bad of [
      { ...input, audience: 'thread' },
      { ...input, audience: 'city', city: '' },
      { ...input, uk: { ...input.uk, body: '' } },
      { ...input, uk: { ...input.uk, title: 'Новые песни' } },
      { ...input, channels: ['email', 'email'] },
    ])
      expect(() => previewAnnouncement(bad)).toThrow();
  });
  it('denies a fan before touching Payload', async () => {
    const create = vi.fn();
    await expect(
      scheduleAnnouncement(
        { create } as unknown as Payload,
        { id: 1, roles: ['fan'] } as User,
        input,
      ),
    ).rejects.toMatchObject({ status: 403 });
    expect(create).not.toHaveBeenCalled();
  });
});

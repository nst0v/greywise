import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ findByID: vi.fn(), find: vi.fn(), update: vi.fn() }));
vi.mock('@/modules/forum/transaction', () => ({
  forumTransaction: async (_headers: Headers, run: (context: unknown) => unknown) =>
    run({ payload: mocks, req: {}, user: { id: 7, blockedUsers: [9], mutedThreads: [11] } }),
}));
vi.mock('@/modules/auth/guards', () => ({ requireUser: vi.fn() }));

import { readFanUploads } from '@/modules/community/access';

import { setSafetyPreference } from './safety';

import type { AccessArgs } from 'payload';

beforeEach(() => {
  mocks.findByID.mockReset().mockRejectedValue(new Error('unreadable'));
  mocks.find.mockReset().mockResolvedValue({ docs: [] });
  mocks.update.mockReset();
});
describe('personal safety preference removal', () => {
  it('lets a fan unmute an inaccessible discussion or unblock a deleted account', async () => {
    await setSafetyPreference(
      new Headers(),
      { id: 11, active: false, locale: 'uk' },
      'mute-thread',
    );
    expect(mocks.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: 7, data: { mutedThreads: [] } }),
    );
    await setSafetyPreference(new Headers(), { id: 9, active: false, locale: 'uk' }, 'block');
    expect(mocks.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: 7, data: { blockedUsers: [] } }),
    );
    expect(mocks.findByID).not.toHaveBeenCalled();
    expect(mocks.find).not.toHaveBeenCalled();
  });
  it('requires access when adding a newly muted discussion', async () => {
    await expect(
      setSafetyPreference(new Headers(), { id: 99, active: true, locale: 'ru' }, 'mute-thread'),
    ).rejects.toThrow('unreadable');
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('applies blocked authors at the shared fan-upload read boundary', async () => {
    expect(
      await readFanUploads({
        req: { user: { id: 7, roles: ['fan'], blockedUsers: [9] } },
      } as AccessArgs),
    ).toMatchObject({ and: expect.arrayContaining([{ author: { not_in: [9] } }]) });
  });
});

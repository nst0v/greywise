import { describe, expect, it, vi } from 'vitest';

import { getBackupStatus } from './backup';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

const user = (role: 'artist' | 'moderator') => ({ id: 1, roles: [role] }) as User;
describe('backup status', () => {
  it('hides operational information from moderators without a query', async () => {
    const find = vi.fn();
    expect(await getBackupStatus({ find } as unknown as Payload, user('moderator'))).toBeNull();
    expect(find).not.toHaveBeenCalled();
  });
  it('reports an unknown status until a real report exists', async () => {
    const find = vi
      .fn()
      .mockResolvedValueOnce({ docs: [] })
      .mockResolvedValueOnce({
        docs: [{ status: 'completed', completedAt: '2026-12-04T00:00:00Z' }],
      });
    expect(await getBackupStatus({ find } as unknown as Payload, user('artist'))).toEqual({
      status: 'unknown',
      completedAt: null,
      restoreTestedAt: null,
    });
    expect(await getBackupStatus({ find } as unknown as Payload, user('artist'))).toEqual({
      status: 'completed',
      completedAt: '2026-12-04T00:00:00Z',
      restoreTestedAt: null,
    });
    expect(find).toHaveBeenLastCalledWith(
      expect.objectContaining({ overrideAccess: false, limit: 1, sort: '-completedAt' }),
    );
  });
});

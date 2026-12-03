import { afterEach, expect, it, vi } from 'vitest';

import { badgeRequest } from '@/components/features/badges/api';

afterEach(() => vi.unstubAllGlobals());

it('treats a refused ticket as a failure even when HTTP succeeds', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ ok: false, error: 'used' })));
  await expect(badgeRequest('ticket', { code: 'USED-TICKET' })).rejects.toThrow('rejected');
});

it('returns a verified ticket and rejects an HTTP error', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ ok: true, attendanceId: 1 }))
    .mockResolvedValueOnce(Response.json({ error: 'forbidden' }, { status: 403 }));
  vi.stubGlobal('fetch', fetcher);
  await expect(badgeRequest('ticket', {})).resolves.toEqual({ ok: true, attendanceId: 1 });
  await expect(badgeRequest('ticket', {})).rejects.toThrow('403');
});

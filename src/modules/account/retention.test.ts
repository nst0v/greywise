import { beforeEach, describe, expect, it, vi } from 'vitest';

import { maintainRetention, retentionCutoff } from './retention';

import type { Payload } from 'payload';

vi.mock('payload', () => ({ createLocalReq: vi.fn(async (input) => input.req) }));
vi.mock('./lifecycle', () => ({ anonymizeAccount: vi.fn() }));
const now = Date.parse('2026-12-04T12:00:00Z');
function fixture(status = 'pending') {
  const execute = vi.fn().mockResolvedValue({ rows: [] });
  const update = vi.fn();
  const queue = vi.fn();
  const find = vi
    .fn()
    .mockImplementation(({ collection }: { collection: string }) =>
      Promise.resolve({ docs: collection === 'fanUploads' ? [{ id: 7 }] : [] }),
    );
  const payload = {
    find,
    findByID: vi
      .fn()
      .mockResolvedValue({ id: 7, status, createdAt: '2026-11-01T00:00:00Z', deletedAt: null }),
    update,
    jobs: { queue },
    db: {
      beginTransaction: vi.fn().mockResolvedValue('tx'),
      sessions: { tx: { db: { execute } } },
      commitTransaction: vi.fn(),
      rollbackTransaction: vi.fn(),
      drizzle: { execute },
    },
  } as unknown as Payload;
  return { payload, update, queue, execute };
}
beforeEach(() => vi.clearAllMocks());
describe('privacy retention', () => {
  it('uses UTC day cutoffs and removes bytes only after rechecking pending status under lock', async () => {
    expect(retentionCutoff(90, now)).toBe('2026-09-05T12:00:00.000Z');
    const { payload, update, queue, execute } = fixture();
    await maintainRetention(payload, now);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 7,
        data: expect.objectContaining({ deletedAt: new Date(now).toISOString() }),
      }),
    );
    expect(queue).toHaveBeenCalledWith(
      expect.objectContaining({ task: 'fan-upload-cleanup', input: { uploadId: 7 } }),
    );
    expect(execute).toHaveBeenCalledTimes(2);
    expect(payload.db.commitTransaction).toHaveBeenCalledWith('tx');
  });
  it('preserves an upload approved between the sweep and row lock', async () => {
    const { payload, update, queue } = fixture('approved');
    await maintainRetention(payload, now);
    expect(update).not.toHaveBeenCalled();
    expect(queue).not.toHaveBeenCalled();
  });
  it('rolls back and retries if quarantine cleanup cannot be queued', async () => {
    const { payload, queue } = fixture();
    queue.mockRejectedValue(new Error('queue unavailable'));
    await expect(maintainRetention(payload, now)).rejects.toThrow('queue unavailable');
    expect(payload.db.rollbackTransaction).toHaveBeenCalledWith('tx');
    expect(payload.db.commitTransaction).not.toHaveBeenCalled();
  });
});

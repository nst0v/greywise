import { beforeEach, describe, expect, it, vi } from 'vitest';

import { notifyFanUpload } from './notifications';

import type { Payload } from 'payload';

const findByID = vi.fn();
const count = vi.fn();
const create = vi.fn();
const payload = { findByID, count, create } as unknown as Payload;
let upload: Record<string, unknown>;
let user: Record<string, unknown>;
beforeEach(() => {
  vi.clearAllMocks();
  upload = { id: 8, author: { id: 7 }, status: 'approved', updatedAt: '2040-01-01T00:00:00Z' };
  user = {
    id: 7,
    locale: 'uk',
    email: 'private-email@example.invalid',
    telegramId: 'private-chat',
  };
  findByID.mockImplementation(async ({ collection }: { collection: string }) =>
    collection === 'fanUploads' ? upload : user,
  );
  count.mockResolvedValue({ totalDocs: 0 });
  create.mockResolvedValue({ id: 10 });
});

describe('fan upload notification jobs', () => {
  it('uses references rather than copying the member identity or private storage into a notification', async () => {
    upload.originalKey = 'private-storage-key';
    await notifyFanUpload(payload, 8, 'approved');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'notifications',
        overrideAccess: true,
        data: expect.objectContaining({
          user: 7,
          type: 'upload',
          groupKey: 'fan-upload:8',
          payload: {
            kind: 'fanUpload.approved',
            uploadId: 8,
            href: '/uk/fans/mine',
            reason: null,
            milestone: null,
            locale: 'uk',
          },
        }),
      }),
    );
    const body = JSON.stringify(create.mock.calls);
    for (const secret of ['private-email', 'private-chat', 'private-storage-key'])
      expect(body).not.toContain(secret);
  });

  it('announces an active editor pick at most once without copying the work', async () => {
    await notifyFanUpload(payload, 8, 'editorPick');
    expect(create).not.toHaveBeenCalled();
    upload.editorPick = true;
    upload.status = 'pending';
    await notifyFanUpload(payload, 8, 'editorPick');
    expect(create).not.toHaveBeenCalled();
    upload.status = 'approved';
    await notifyFanUpload(payload, 8, 'editorPick');
    expect(create.mock.calls[0]?.[0].data).toMatchObject({
      user: 7,
      type: 'upload',
      dedupeKey: 'fan-upload:8:editorPick',
      payload: {
        kind: 'fanUpload.editorPick',
        href: '/uk/fans/videos/8',
        localized: { uk: { title: 'Твоя робота у добірці greywiese' } },
      },
    });
    count.mockResolvedValue({ totalDocs: 1 });
    await notifyFanUpload(payload, 8, 'editorPick');
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('keeps a rejection reason only in the recipient-scoped moderation notice', async () => {
    upload.status = 'rejected';
    upload.rejectedReason = 'На фото есть чужой адрес.';
    upload.author = 7;
    user.locale = 'ru';
    await notifyFanUpload(payload, 8, 'rejected');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          user: 7,
          dedupeKey: 'fan-upload:8:rejected:2040-01-01T00:00:00Z',
          payload: expect.objectContaining({
            reason: 'На фото есть чужой адрес.',
            href: '/ru/fans/mine',
          }),
        }),
      }),
    );
  });

  it.each(['deletedAt', 'anonymizedAt', 'bannedAt'])(
    'does not contact an unavailable account (%s)',
    async (field) => {
      user[field] = '2040-01-01T00:00:00Z';
      await notifyFanUpload(payload, 8, 'approved');
      expect(count).not.toHaveBeenCalled();
      expect(create).not.toHaveBeenCalled();
    },
  );

  it('skips removed or superseded upload states before reading the recipient', async () => {
    upload.deletedAt = '2040-01-01T00:00:00Z';
    await notifyFanUpload(payload, 8, 'approved');
    upload.deletedAt = null;
    upload.status = 'pending';
    await notifyFanUpload(payload, 8, 'approved');
    expect(findByID.mock.calls.every((call) => call[0].collection === 'fanUploads')).toBe(true);
    expect(create).not.toHaveBeenCalled();
  });

  it.each([
    [undefined, []],
    [9, []],
    [10, [10]],
    [49, [10]],
    [50, [10, 50]],
    [100, [10, 50, 100]],
  ])('creates only reached milestone notices at %s likes', async (likes, thresholds) => {
    upload.likesCount = likes;
    await notifyFanUpload(payload, 8, 'milestone');
    expect(create.mock.calls.map((call) => call[0].data.payload.milestone)).toEqual(thresholds);
    expect(create.mock.calls.map((call) => call[0].data.dedupeKey)).toEqual(
      thresholds.map((threshold) => `fan-upload:8:milestone:${threshold}`),
    );
  });

  it('reuses completed dedupe keys instead of resending on a job replay', async () => {
    count.mockResolvedValue({ totalDocs: 1 });
    await notifyFanUpload(payload, 8, 'approved');
    expect(create).not.toHaveBeenCalled();
  });

  it('accepts a concurrent unique winner while propagating an actual persistence failure for retry', async () => {
    const error = new Error('persistence unavailable');
    create.mockRejectedValue(error);
    count.mockResolvedValueOnce({ totalDocs: 0 }).mockResolvedValueOnce({ totalDocs: 1 });
    await expect(notifyFanUpload(payload, 8, 'approved')).resolves.toBeUndefined();
    count.mockResolvedValue({ totalDocs: 0 });
    await expect(notifyFanUpload(payload, 8, 'approved')).rejects.toBe(error);
  });
});

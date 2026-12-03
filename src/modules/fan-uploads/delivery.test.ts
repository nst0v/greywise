import { beforeEach, describe, expect, it, vi } from 'vitest';

const { send, read, get, internal } = vi.hoisted(() => ({
  send: vi.fn(),
  read: vi.fn(),
  get: vi.fn(),
  internal: vi.fn(),
}));
vi.mock('@/lib/s3', () => ({ getStorage: () => ({ send }) }));
vi.mock('./read', () => ({ getFanContext: get, readFanUpload: read }));
vi.mock('./http', () => ({
  fanNoStore: { 'cache-control': 'private, no-store' },
  fanError: (error: { status?: number }) => new Response(null, { status: error.status ?? 503 }),
}));

import { deliverFanMedia } from './delivery';
import { fanMediaUrl } from './token';

beforeEach(() => {
  vi.clearAllMocks();
  get.mockResolvedValue({ payload: { findByID: internal }, req: {} });
  read.mockResolvedValue({
    id: 1,
    author: 5,
    kind: 'image',
    status: 'approved',
    processingStatus: 'ready',
  });
  internal.mockResolvedValue({
    id: 1,
    author: 5,
    kind: 'image',
    status: 'approved',
    processingStatus: 'ready',
    variants: { 800: 'fans/processed/1/800.webp' },
    originalKey: 'fans/processed/1/original.webp',
  });
  send.mockResolvedValue({
    Body: {
      transformToWebStream: () =>
        new ReadableStream({
          start(controller) {
            controller.close();
          },
        }),
    },
  });
});
describe('fan file access', () => {
  it('rejects pending and rejected files for a guest before touching storage', async () => {
    for (const status of ['pending', 'rejected']) {
      read.mockRejectedValueOnce({ status: 404, uploadStatus: status });
      expect(
        (await deliverFanMedia(new Request(`https://portal.invalid${fanMediaUrl(1, '800')}`), '1'))
          .status,
      ).toBe(404);
      expect(send).not.toHaveBeenCalled();
    }
  });
  it('never sends quarantined originals and denies an original to anyone other than author', async () => {
    expect(
      (
        await deliverFanMedia(
          new Request(`https://portal.invalid${fanMediaUrl(1, 'original')}`),
          '1',
        )
      ).status,
    ).toBe(404);
    expect(send).not.toHaveBeenCalled();
    internal.mockResolvedValueOnce({ kind: 'image', variants: { 800: 'fans/quarantine/secret' } });
    expect(
      (await deliverFanMedia(new Request(`https://portal.invalid${fanMediaUrl(1, '800')}`), '1'))
        .status,
    ).toBe(404);
    expect(send).not.toHaveBeenCalled();
  });
  it('rechecks authorization for each signed request and never redirects to storage', async () => {
    const response = await deliverFanMedia(
      new Request(`https://portal.invalid${fanMediaUrl(1, '800')}`),
      '1',
    );
    expect(response.status).toBe(200);
    expect(read).toHaveBeenCalledTimes(1);
    expect(response.headers.get('location')).toBeNull();
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    const bad = await deliverFanMedia(
      new Request(`https://portal.invalid${fanMediaUrl(1, '800', Date.now() - 700000)}`),
      '1',
    );
    expect(bad.status).toBe(404);
  });
});

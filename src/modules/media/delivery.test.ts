import sharp from 'sharp';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { send, authorize, viewer } = vi.hoisted(() => ({
  send: vi.fn(),
  authorize: vi.fn(),
  viewer: vi.fn(),
}));
vi.mock('@/lib/s3', () => ({ getStorage: () => ({ send }) }));
vi.mock('@/modules/access/viewer', () => ({ getContentViewer: viewer }));
vi.mock('./authorize', async (original) => ({
  ...(await original<typeof import('./authorize')>()),
  authorizeMedia: authorize,
}));

import { MediaAccessError } from './authorize';
import { deliverMedia } from './delivery';

beforeEach(() => {
  vi.clearAllMocks();
  viewer.mockResolvedValue({});
  authorize.mockResolvedValue({
    file: { filename: 'original-secret.jpg', _objectKey: 'secret-folder', mimeType: 'image/jpeg' },
    private: true,
  });
});
describe('media delivery', () => {
  it('streams a Range with no storage or original filename header', async () => {
    send.mockResolvedValue({
      Body: {
        transformToWebStream: () =>
          new ReadableStream({
            start(c) {
              c.enqueue(new Uint8Array([7, 8]));
              c.close();
            },
          }),
      },
      ContentLength: 2,
      ContentRange: 'bytes 0-1/99',
    });
    const response = await deliverMedia(
      new Request('https://portal.invalid/api/media/audio/1', { headers: { range: 'bytes=0-1' } }),
      'audio',
      '1',
    );
    expect(response.status).toBe(206);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('content-range')).toBe('bytes 0-1/99');
    expect(JSON.stringify([...response.headers])).not.toContain('secret');
    expect(send.mock.calls[0]?.[0].input.Key).toBe('secret-folder/original-secret.jpg');
    expect(await response.arrayBuffer()).toHaveProperty('byteLength', 2);
  });
  it('rejects locked downloads without a storage request or revealing a URL', async () => {
    authorize.mockRejectedValue(new MediaAccessError(403));
    const response = await deliverMedia(
      new Request('https://portal.invalid/api/media/audio/1'),
      'audio',
      '1',
    );
    expect(response.status).toBe(403);
    expect(send).not.toHaveBeenCalled();
    expect(await response.text()).toBe('');
    expect(response.headers.get('location')).toBeNull();
  });
  it('creates a 24 px metadata-free blurred image rather than returning the original', async () => {
    const original = await sharp({
      create: { width: 400, height: 600, channels: 3, background: '#ff0000' },
    })
      .jpeg()
      .toBuffer();
    send.mockResolvedValue({ Body: { transformToByteArray: async () => original } });
    const response = await deliverMedia(
      new Request('https://portal.invalid/api/media/gallery/1/preview'),
      'gallery',
      '1',
      true,
    );
    const bytes = Buffer.from(await response.arrayBuffer());
    const metadata = await sharp(bytes).metadata();
    expect(Math.max(metadata.width ?? 0, metadata.height ?? 0)).toBe(24);
    expect(bytes.equals(original)).toBe(false);
    expect(bytes.toString()).not.toContain('secret');
  });
  it('rejects bad identifiers and Range syntax before authorization', async () => {
    expect(
      (
        await deliverMedia(
          new Request('https://portal.invalid/api/media/audio/bad'),
          'audio',
          'bad',
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await deliverMedia(
          new Request('https://portal.invalid/api/media/audio/1', {
            headers: { range: 'bytes=0-1,2-3' },
          }),
          'audio',
          '1',
        )
      ).status,
    ).toBe(416);
    expect(viewer).not.toHaveBeenCalled();
  });
});

import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';

const transaction = vi.hoisted(() => vi.fn());
vi.mock('./transaction', () => ({ forumTransaction: transaction }));

import { prepareForumImage, uploadForumImage } from './upload';

import type { ForumWriteContext } from './transaction';

const png = await sharp({ create: { width: 20, height: 10, channels: 3, background: '#ffffff' } })
  .png()
  .toBuffer();
describe('forum attachment preparation', () => {
  it('re-encodes a valid raster and strips original metadata', async () => {
    const result = await prepareForumImage(
      new File([new Uint8Array(png)], 'photo.png', { type: 'image/png' }),
    );
    const metadata = await sharp(result).metadata();
    expect(metadata.format).toBe('webp');
    expect(metadata.width).toBe(20);
    expect(metadata.height).toBe(10);
    expect(metadata.exif).toBeUndefined();
  });
  it.each([
    ['ru', 'Фотография к сообщению'],
    ['uk', 'Світлина до повідомлення'],
  ] as const)(
    'uses localized attachment alt text for %s accounts with Latin nicknames',
    async (locale, alt) => {
      const create = vi.fn().mockResolvedValue({ id: 8 });
      const context = {
        payload: { create },
        req: {},
        user: { id: 7, roles: ['fan'], locale, nickname: 'latin_name_7' },
      } as unknown as ForumWriteContext;
      transaction.mockImplementationOnce(
        async (_headers: Headers, run: (value: ForumWriteContext) => Promise<unknown>) =>
          run(context),
      );
      const form = new FormData();
      form.set('image', new File([new Uint8Array(png)], 'photo.png', { type: 'image/png' }));
      await uploadForumImage(form, new Headers());
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ locale, data: { owner: 7, alt } }),
      );
    },
  );
  it('rejects SVG, MIME mismatch and malformed data before storing anything', async () => {
    await expect(
      prepareForumImage(new File(['<svg/>'], 'photo.svg', { type: 'image/svg+xml' })),
    ).rejects.toMatchObject({ code: 'validation' });
    await expect(
      prepareForumImage(new File([new Uint8Array(png)], 'photo.jpg', { type: 'image/jpeg' })),
    ).rejects.toMatchObject({ code: 'validation' });
    await expect(
      prepareForumImage(
        new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], 'photo.png', {
          type: 'image/png',
        }),
      ),
    ).rejects.toMatchObject({ code: 'validation' });
  });
});

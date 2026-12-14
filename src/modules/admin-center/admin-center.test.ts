import { beforeEach, describe, expect, it, vi } from 'vitest';

const { features } = vi.hoisted(() => ({ features: { vip: true, blog: true } }));
vi.mock('@/modules/settings/runtime', () => ({
  getSitePolicy: async () => ({ features }),
}));

vi.mock('payload', () => ({
  createLocalReq: vi.fn(async ({ user, req }) => ({ ...req, user, context: {} })),
}));

import { publishBilingualPost } from './publication';
import { batchCaptionSchema, moveReel, quickPublicationSchema, reelOrderSchema } from './schema';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

const artist = { id: 8, roles: ['artist'] } as User;
const input = {
  collection: 'posts',
  ru: { title: 'Вечер рядом', body: 'Новая песня.' },
  uk: { title: 'Вечір поруч', body: 'Нова пісня.' },
};
const fixture = () => ({
  db: {
    beginTransaction: vi.fn(async () => 1),
    commitTransaction: vi.fn(),
    rollbackTransaction: vi.fn(),
  },
  create: vi.fn(async () => ({ id: 42 })),
  update: vi.fn(async () => ({ id: 42 })),
});
let payload: ReturnType<typeof fixture>;
beforeEach(() => {
  payload = fixture();
  features.vip = true;
  features.blog = true;
});

describe('phone publishing and reel ordering', () => {
  it('requires both independently supplied translations and rejects duplicate reel ids', () => {
    expect(quickPublicationSchema.safeParse(input).success).toBe(true);
    expect(
      quickPublicationSchema.safeParse({ ...input, uk: { ...input.uk, body: '' } }).success,
    ).toBe(false);
    expect(reelOrderSchema.safeParse({ ids: [1, 1] }).success).toBe(false);
    expect(batchCaptionSchema.safeParse({ ru: 'Подпись', uk: '' }).success).toBe(false);
  });
  it('uses the public personal format by default', () => {
    expect(quickPublicationSchema.parse(input)).toMatchObject({
      format: 'personal',
      minLevel: 0,
      pinned: false,
    });
  });
  it.each([
    { collection: 'news', minLevel: 1 },
    { minLevel: 200 },
    { minLevel: '1' },
    { pinned: 'false' },
    { cover: -1 },
    { cover: 2.5 },
    { cover: '7' },
    { cover: { id: 8, filename: 'private.webp' } },
    { collection: 'news', cover: 4 },
    { series: 'unknown' },
    { format: 'unknown' },
    { ru: { ...input.ru, excerpt: 'A'.repeat(601) } },
  ])('rejects invalid quick post options %o', async (changes) => {
    await expect(
      publishBilingualPost(payload as unknown as Payload, artist, {
        ...input,
        ...changes,
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(payload.db.beginTransaction).not.toHaveBeenCalled();
  });
  it('honors feature overrides before opening a publishing transaction', async () => {
    features.vip = false;
    await expect(
      publishBilingualPost(payload as unknown as Payload, artist, { ...input, minLevel: 1 }),
    ).rejects.toMatchObject({ status: 404 });
    features.blog = false;
    await expect(
      publishBilingualPost(payload as unknown as Payload, artist, input),
    ).rejects.toMatchObject({ status: 404 });
    expect(payload.db.beginTransaction).not.toHaveBeenCalled();
  });
  it('moves a reel without mutating the source and handles boundary presses', () => {
    const source = [1, 2, 3];
    expect(moveReel(source, 0, 2)).toEqual([2, 3, 1]);
    expect(moveReel(source, 1, -1)).toEqual(source);
    expect(source).toEqual([1, 2, 3]);
  });
  it('saves both drafts before publishing once inside one transaction', async () => {
    await expect(
      publishBilingualPost(payload as unknown as Payload, artist, input),
    ).resolves.toEqual({ ok: true, id: 42 });
    expect(payload.create).toHaveBeenCalledWith(
      expect.objectContaining({
        locale: 'ru',
        draft: true,
        overrideAccess: false,
        data: expect.objectContaining({ author: 8, _status: 'draft' }),
      }),
    );
    expect(payload.update.mock.calls).toHaveLength(2);
    expect(payload.update).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        locale: 'uk',
        draft: true,
        data: expect.objectContaining({ title: input.uk.title }),
      }),
    );
    expect(payload.update).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        locale: 'ru',
        data: expect.objectContaining({ _status: 'published' }),
      }),
    );
    expect(payload.db.commitTransaction).toHaveBeenCalledWith(1);
  });
  it('rejects moderator publishing before any write', async () => {
    await expect(
      publishBilingualPost(
        payload as unknown as Payload,
        { id: 9, roles: ['moderator'] } as User,
        input,
      ),
    ).rejects.toMatchObject({ status: 403 });
    expect(payload.db.beginTransaction).not.toHaveBeenCalled();
  });
  it('sets the optional cover on the access-checked publication shared by both languages', async () => {
    await publishBilingualPost(payload as unknown as Payload, artist, {
      ...input,
      cover: 12,
      pinned: true,
    });
    expect(payload.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        collection: 'posts',
        req: expect.objectContaining({ user: artist, transactionID: 1 }),
        overrideAccess: false,
        data: expect.objectContaining({ _status: 'published', cover: 12 }),
      }),
    );
  });
  it('rolls back both languages when publication fails', async () => {
    payload.update.mockRejectedValueOnce(new Error('save failed'));
    await expect(
      publishBilingualPost(payload as unknown as Payload, artist, input),
    ).rejects.toThrow('save failed');
    expect(payload.db.rollbackTransaction).toHaveBeenCalledWith(1);
    expect(payload.db.commitTransaction).not.toHaveBeenCalled();
  });
});

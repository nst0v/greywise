import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ find: vi.fn(), create: vi.fn() }));
vi.mock('@/lib/payload', () => ({ getPayloadClient: async () => mocks }));
vi.mock('payload', () => ({ createLocalReq: async (options: unknown) => options }));

import { env } from '@/lib/env';

import { submitCopyrightNotice } from './copyright';
import { copyrightInput } from './copyright-schema';

const input = {
  kind: 'notice',
  claimant: 'Test author',
  email: 'author@example.invalid',
  contentUrl: new URL('/ru/fans/videos/1', env.NEXT_PUBLIC_SITE_URL).href,
  work: 'An original test recording',
  explanation: 'This copy was posted without my permission.',
  signature: 'Test author',
  truthful: true,
  locale: 'uk',
};
beforeEach(() => {
  mocks.find.mockReset();
  mocks.create.mockReset();
});
describe('copyright intake', () => {
  it('requires an accurate signed declaration, bounded text and a counter reference', () => {
    expect(copyrightInput.safeParse(input).success).toBe(true);
    for (const change of [
      { truthful: false },
      { email: 'broken' },
      { signature: '' },
      { work: 'x'.repeat(4001) },
      { kind: 'counter' },
      { contentUrl: 'javascript:alert(1)' },
    ])
      expect(copyrightInput.safeParse({ ...input, ...change }).success).toBe(false);
  });
  it('stores the notice through restricted Local API and returns only a case reference', async () => {
    const result = await submitCopyrightNotice(input, new Headers());
    expect(result).toEqual({ ok: true, reference: expect.any(String) });
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'copyrightNotices',
        overrideAccess: false,
        data: expect.objectContaining({ kind: 'notice', status: 'pending', locale: 'uk' }),
      }),
    );
    expect(mocks.find).not.toHaveBeenCalled();
  });
  it('rejects external targets and unknown original cases without saving anything', async () => {
    await expect(
      submitCopyrightNotice(
        { ...input, contentUrl: 'https://example.invalid/work' },
        new Headers(),
      ),
    ).rejects.toMatchObject({ code: 'validation' });
    mocks.find.mockResolvedValue({ docs: [] });
    await expect(
      submitCopyrightNotice(
        { ...input, kind: 'counter', originalReference: crypto.randomUUID() },
        new Headers(),
      ),
    ).rejects.toMatchObject({ code: 'validation' });
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it('links counter-notices to the original without automatically changing content', async () => {
    mocks.find.mockResolvedValue({ docs: [{ id: 7 }] });
    await submitCopyrightNotice(
      { ...input, kind: 'counter', originalReference: crypto.randomUUID() },
      new Headers(),
    );
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          kind: 'counter',
          originalNotice: 7,
          status: 'counterPending',
        }),
      }),
    );
  });
});

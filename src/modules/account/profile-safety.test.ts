import { describe, expect, it, vi } from 'vitest';

import { unsafeProfileText } from './profile-safety';

import type { User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

const original = {
  id: 3,
  roles: ['fan'],
  createdAt: '2026-12-04T00:00:00Z',
  nickname: 'тиха.дівчина',
  bio: '',
} as User;
function fixture() {
  const find = vi.fn().mockResolvedValue({
    docs: [{ pattern: 'ненавиджу тебе', kind: 'phrase', severity: 'hide', category: 'hate' }],
    hasNextPage: false,
  });
  const count = vi.fn().mockResolvedValue({ totalDocs: 0 });
  return { find, count, payload: { find, count } as unknown as Payload };
}
describe('public profile text safety', () => {
  it('allows clean mixed-language bios and dotted nicknames without premoderation', async () => {
    const { payload } = fixture();
    await expect(
      unsafeProfileText(
        payload,
        {} as PayloadRequest,
        { bio: 'Люблю музику и тихие вечера', nickname: 'тиха.дівчина' },
        original,
      ),
    ).resolves.toBe(false);
    await expect(
      unsafeProfileText(payload, {} as PayloadRequest, { nickname: 'нова.дівчина' }, original),
    ).resolves.toBe(false);
  });
  it('rejects private data, hate and shorteners before profile publication', async () => {
    const { payload } = fixture();
    for (const bio of [
      'Напиши мені: person@example.invalid',
      'ненавиджу тебе',
      'https://bit.ly/claim',
    ])
      await expect(
        unsafeProfileText(payload, {} as PayloadRequest, { bio }, original),
      ).resolves.toBe(true);
  });
  it('treats a new account without an assigned ID as untrusted without querying invalid IDs', async () => {
    const { payload, count } = fixture();
    await expect(
      unsafeProfileText(
        payload,
        {} as PayloadRequest,
        { bio: 'Люблю музику', nickname: 'нова.дівчина' },
        {} as User,
      ),
    ).resolves.toBe(false);
    expect(count).not.toHaveBeenCalled();
  });
  it('enforces new-account links but permits unchanged legacy fields', async () => {
    const { payload, find } = fixture();
    await expect(
      unsafeProfileText(
        payload,
        {} as PayloadRequest,
        { bio: 'https://example.invalid/story' },
        original,
      ),
    ).resolves.toBe(true);
    find.mockClear();
    await expect(
      unsafeProfileText(
        payload,
        {} as PayloadRequest,
        { nickname: original.nickname, bio: original.bio },
        original,
      ),
    ).resolves.toBe(false);
    expect(find).not.toHaveBeenCalled();
  });
});

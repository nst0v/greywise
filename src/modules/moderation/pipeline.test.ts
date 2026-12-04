import { describe, expect, it, vi } from 'vitest';

import { ModerationPipeline } from '@/modules/forum/moderation';

import { defaultWordFilters } from './seed';
import { getModerationTrust } from './trust';

import type { User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

const now = Date.parse('2026-12-04T12:00:00Z');
const user = (change: Partial<User> = {}) =>
  ({
    id: 7,
    roles: ['fan'],
    createdAt: new Date(now - 4 * 86400000).toISOString(),
    shadowBannedAt: null,
    trustRevokedAt: null,
    ...change,
  }) as User;
function context(approved = 0, duplicate = false) {
  const count = vi.fn(async (options: { collection: string; where: Record<string, unknown> }) => ({
    totalDocs:
      'moderationFingerprint' in options.where
        ? duplicate
          ? 1
          : 0
        : options.collection === 'threads'
          ? approved
          : 0,
  }));
  const find = vi.fn().mockResolvedValue({ docs: defaultWordFilters, hasNextPage: false });
  return { payload: { count, find } as unknown as Payload, req: {} as PayloadRequest };
}
describe('moderation pipeline policy', () => {
  it('pre-moderates the first three posts without punishing mixed-language text', async () => {
    const result = await ModerationPipeline.check(
      { body: 'Спасибо, дякую за пісню', language: 'other', author: user() },
      context(2),
    );
    expect(result.status).toBe('pending');
    expect(result.moderationReasons).toEqual([]);
    expect(
      (
        await ModerationPipeline.check(
          { body: 'Спасибо, дякую за пісню', language: 'other', author: user() },
          context(3),
        )
      ).status,
    ).toBe('visible');
  });
  it('hides hate at priority one without changing any account penalty', async () => {
    const ctx = context(5);
    const result = await ModerationPipeline.check(
      { body: 'Геїв треба вбивати', language: 'ru', author: user() },
      ctx,
    );
    expect(result).toMatchObject({ status: 'hidden', moderationPriority: 1 });
    expect(result.moderationReasons).toContainEqual({
      code: 'wordFilter',
      category: 'hate',
      severity: 'block',
    });
    expect(Object.keys(ctx.payload).sort()).toEqual(['count', 'find']);
  });
  it('revokes automatic trust immediately on a human revocation or shadow restriction', async () => {
    for (const author of [
      user({ trustRevokedAt: new Date(now).toISOString() }),
      user({ shadowBannedAt: new Date(now).toISOString() }),
    ])
      expect(
        (
          await ModerationPipeline.check(
            { body: 'Слушаем вместе', language: 'ru', author },
            context(8),
          )
        ).status,
      ).toBe('pending');
  });
  it('requires both three approvals and an account age of three days for links', async () => {
    const ctx = context(3);
    expect(
      (
        await getModerationTrust(
          ctx.payload,
          ctx.req,
          user({ createdAt: new Date(now - 3 * 86400000).toISOString() }),
          now,
        )
      ).linksAllowed,
    ).toBe(true);
    expect(
      (
        await getModerationTrust(
          ctx.payload,
          ctx.req,
          user({ createdAt: new Date(now - 3 * 86400000 + 1).toISOString() }),
          now,
        )
      ).linksAllowed,
    ).toBe(false);
    const young = user({ createdAt: new Date(Date.now() - 86400000).toISOString() });
    expect(
      (
        await ModerationPipeline.check(
          { body: 'https://example.com/song', language: 'uk', author: young },
          context(3),
        )
      ).status,
    ).toBe('hidden');
    expect(
      (
        await ModerationPipeline.check(
          { body: 'https://example.com/song', language: 'uk', author: user() },
          context(2),
        )
      ).status,
    ).toBe('hidden');
  });
  it('hides duplicates and sends images to manual review', async () => {
    expect(
      (
        await ModerationPipeline.check(
          { body: 'Снова одно и то же', language: 'ru', author: user() },
          context(3, true),
        )
      ).moderationReasons,
    ).toContainEqual({ code: 'duplicate', category: 'spam', severity: 'hide' });
    expect(
      (
        await ModerationPipeline.check(
          { body: 'Мой концертный кадр', language: 'ru', author: user(), images: [1] },
          context(3),
        )
      ).status,
    ).toBe('pending');
  });
});

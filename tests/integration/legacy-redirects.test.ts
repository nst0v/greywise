import { randomUUID } from 'node:crypto';

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import * as featureFlags from '@/config/features';
import { getPayloadClient } from '@/lib/payload';
import { importLegacyContent } from '@/modules/migration/importer';
import { resolveLegacyRedirect } from '@/modules/migration/redirects';
import { legacyItemSchema } from '@/modules/migration/source';
import { userFactory } from '@/testing/factories/identity';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
let user: User;
const prefix = `legacy-redirect-${randomUUID()}`;

beforeAll(async () => {
  payload = await getPayloadClient();
  user = await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context: { skipPasswordBreachCheck: true },
    data: userFactory('ru', Date.now(), 'artist'),
  });
}, 30_000);
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  try {
    if (user)
      await payload.delete({
        collection: 'threads',
        overrideAccess: true,
        context: { forumMutation: true },
        where: { author: { equals: user.id } },
      });
    for (const collection of ['posts', 'courses'] as const)
      await payload.delete({
        collection,
        overrideAccess: true,
        where: { legacyId: { like: prefix } },
        trash: true,
      });
    await payload.delete({
      collection: 'redirects',
      overrideAccess: true,
      where: { fromPath: { like: `/${prefix}` } },
    });
    if (user) await payload.delete({ collection: 'users', id: user.id, overrideAccess: true });
  } finally {
    await payload?.destroy();
  }
}, 30_000);

async function importedTarget(
  type: 'post' | 'course',
  suffix: string,
  publish: boolean,
  future = false,
): Promise<{ id: number; collection: 'posts' | 'courses'; source: string; destination: string }> {
  const slug = `${prefix}-${type}-${suffix}`;
  const item = legacyItemSchema.parse({
    id: slug,
    type,
    url: `https://www.greywiese.blog/${slug}/`,
    slug,
    title: 'Запись из архива',
    html: '<p>Текст для редакторской проверки</p>',
    publishedAt: new Date(Date.now() + (future ? 86400000 : -86400000)).toISOString(),
  });
  const report = await importLegacyContent(
    { items: [item], skipped: [] },
    { dryRun: false },
    { payload, user },
  );
  expect(report.failed).toEqual([]);
  const collection = type === 'post' ? 'posts' : 'courses';
  const document = (
    await payload.find({
      collection,
      locale: 'ru',
      user,
      overrideAccess: false,
      draft: true,
      depth: 0,
      limit: 1,
      select: { slug: true },
      where: { legacyId: { equals: slug } },
    })
  ).docs[0];
  if (!document) throw new Error('Missing imported draft fixture');
  if (publish)
    await payload.update({
      collection,
      id: document.id,
      locale: 'ru',
      user,
      overrideAccess: false,
      data: { _status: 'published', singleLanguage: true, minLevel: 1 },
    });
  return {
    id: document.id,
    collection,
    source: `/${slug}/`,
    destination: `/ru/${type === 'post' ? 'journal' : 'courses'}/${slug}`,
  };
}

describe('published legacy redirect destinations', () => {
  it.each(['post', 'course'] as const)(
    'forwards a published VIP %s to its public teaser without exposing its body',
    async (type) => {
      const target = await importedTarget(type, 'vip', true);
      const anonymous = await payload.find({
        collection: target.collection,
        overrideAccess: false,
        depth: 0,
        limit: 1,
        where: { id: { equals: target.id } },
      });
      expect(anonymous.docs).toEqual([]);
      expect(await resolveLegacyRedirect(target.source)).toBe(target.destination);
    },
    30_000,
  );
  it('does not activate draft or future-dated destinations', async () => {
    const draft = await importedTarget('post', 'draft', false);
    const future = await importedTarget('post', 'future', true, true);
    expect(await resolveLegacyRedirect(draft.source)).toBeNull();
    expect(await resolveLegacyRedirect(future.source)).toBeNull();
  }, 30_000);
  it.each(['post', 'course'] as const)(
    'does not forward into a disabled %s feature',
    async (type) => {
      const target = await importedTarget(type, 'disabled', true);
      const disabled = type === 'post' ? 'blog' : 'courses';
      vi.spyOn(featureFlags, 'isEnabled').mockImplementation((feature) => feature !== disabled);
      expect(await resolveLegacyRedirect(target.source)).toBeNull();
    },
    30_000,
  );
});

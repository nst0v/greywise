import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { portalCollections } from '@/collections';
import { getPayloadClient } from '@/lib/payload';
import { roles } from '@/modules/schema/constants';
import {
  createFactoryGraph,
  deleteFactoryGraph,
  factories,
  factoryOrder,
} from '@/testing/factories';
import { userFactory } from '@/testing/factories/identity';

import type { Locale } from '@/i18n/config';
import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
const graphs: Record<string, number>[] = [];
const roleUsers: User[] = [];
const runIndex = Math.floor(Date.now() / 10) % 1_000_000_000;

beforeAll(async () => {
  payload = await getPayloadClient();
}, 30_000);
afterAll(async () => {
  try {
    for (const graph of graphs.reverse()) await deleteFactoryGraph(payload, graph);
    for (const user of roleUsers)
      await payload.delete({ collection: 'users', id: user.id, overrideAccess: true });
  } finally {
    if (payload) await payload.destroy();
  }
}, 60_000);

function id(refs: Record<string, number>, collection: string): number {
  const value = refs[collection];
  if (!value) throw new Error(`Missing persisted fixture: ${collection}`);
  return value;
}

describe('schema migrated bilingual factory graphs', () => {
  it('has a factory and a topological write slot for every registered collection', () => {
    const slugs = portalCollections.map((collection) => collection.slug).sort();
    expect([...factoryOrder].sort()).toEqual(slugs);
    expect(Object.keys(factories).sort()).toEqual(slugs);
  });

  it.each(['ru', 'uk'] as const)(
    'persists the complete %s graph with real image and audio uploads',
    async (locale: Locale) => {
      const refs = await createFactoryGraph(payload, locale, runIndex + (locale === 'ru' ? 0 : 1));
      graphs.push(refs);
      expect(Object.keys(refs).length).toBe(portalCollections.length);
      for (const collection of factoryOrder) {
        const doc = await payload.findByID({
          collection,
          id: id(refs, collection),
          locale,
          fallbackLocale: false,
          overrideAccess: true,
          depth: 0,
        });
        expect(doc.id, collection).toBe(refs[collection]);
        const title: unknown = Reflect.get(doc, 'title');
        if (locale === 'uk' && typeof title === 'string') expect(title).not.toMatch(/[ыэъё]/iu);
      }
      const image = await payload.findByID({
        collection: 'media',
        id: id(refs, 'media'),
        overrideAccess: true,
      });
      const audio = await payload.findByID({
        collection: 'privateMedia',
        id: id(refs, 'privateMedia'),
        overrideAccess: true,
      });
      expect(image.mimeType).toBe('image/png');
      expect(audio.mimeType).toBe('audio/wav');
    },
    90_000,
  );

  it('executes every role/collection read against PostgreSQL without invalid access queries', async () => {
    for (const [index, role] of roles.entries()) {
      const user = await payload.create({
        collection: 'users',
        overrideAccess: true,
        disableVerificationEmail: true,
        context: { skipPasswordBreachCheck: true, subscriptionEvent: true },
        data: userFactory('ru', runIndex + 10 + index, role),
      });
      roleUsers.push(user);
      for (const collection of factoryOrder) {
        try {
          await payload.find({
            collection,
            user,
            overrideAccess: false,
            depth: 0,
            limit: 1,
            locale: 'ru',
          });
        } catch (error) {
          expect(error, `${role}: ${collection}`).toMatchObject({ status: 403 });
        }
      }
    }
  }, 90_000);

  it('enforces paid and adult forum gates, pending replies, and subscription expiry', async () => {
    const refs = graphs[0];
    if (!refs) throw new Error('Missing graph');
    const userId = id(refs, 'users');
    const categoryId = id(refs, 'forumCategories');
    const threadId = id(refs, 'threads');
    const postId = id(refs, 'posts_forum');
    const fan = await payload.findByID({ collection: 'users', id: userId, overrideAccess: true });
    await payload.update({
      collection: 'forumCategories',
      id: categoryId,
      overrideAccess: true,
      data: { isVipOnly: true, isAdult: true },
    });
    await expect(
      payload.findByID({ collection: 'threads', id: threadId, user: fan, overrideAccess: false }),
    ).rejects.toMatchObject({ status: 404 });
    await payload.update({
      collection: 'plans',
      id: id(refs, 'plans'),
      overrideAccess: true,
      data: { isActive: true },
    });
    await payload.update({
      collection: 'subscriptions',
      id: id(refs, 'subscriptions'),
      overrideAccess: true,
      data: {
        status: 'active',
        currentPeriodStart: new Date(Date.now() - 3_600_000).toISOString(),
        currentPeriodEnd: new Date(Date.now() + 3_600_000).toISOString(),
      },
    });
    await expect(
      payload.findByID({ collection: 'threads', id: threadId, user: fan, overrideAccess: false }),
    ).rejects.toMatchObject({ status: 404 });
    const adultFan = await payload.update({
      collection: 'users',
      id: userId,
      overrideAccess: true,
      data: { adultConfirmedAt: new Date().toISOString() },
    });
    await expect(
      payload.findByID({
        collection: 'threads',
        id: threadId,
        user: adultFan,
        overrideAccess: false,
        depth: 0,
      }),
    ).resolves.toMatchObject({ id: threadId });
    await payload.update({
      collection: 'posts_forum',
      id: postId,
      overrideAccess: true,
      data: { status: 'pending' },
    });
    await expect(
      payload.findByID({
        collection: 'posts_forum',
        id: postId,
        user: adultFan,
        overrideAccess: false,
        depth: 0,
      }),
    ).resolves.toMatchObject({ status: 'pending', author: adultFan.id });
    const otherGraph = graphs[1];
    if (!otherGraph) throw new Error('Missing second-locale graph');
    await payload.update({
      collection: 'plans',
      id: id(otherGraph, 'plans'),
      locale: 'uk',
      overrideAccess: true,
      data: { isActive: true },
    });
    await payload.update({
      collection: 'subscriptions',
      id: id(otherGraph, 'subscriptions'),
      overrideAccess: true,
      data: {
        status: 'active',
        currentPeriodStart: new Date(Date.now() - 3_600_000).toISOString(),
        currentPeriodEnd: new Date(Date.now() + 3_600_000).toISOString(),
      },
    });
    const otherAdultFan = await payload.update({
      collection: 'users',
      id: id(otherGraph, 'users'),
      overrideAccess: true,
      data: { adultConfirmedAt: new Date().toISOString() },
    });
    await expect(
      payload.findByID({
        collection: 'threads',
        id: threadId,
        user: otherAdultFan,
        overrideAccess: false,
        depth: 0,
      }),
    ).resolves.toMatchObject({ id: threadId });
    await expect(
      payload.findByID({
        collection: 'posts_forum',
        id: postId,
        user: otherAdultFan,
        overrideAccess: false,
        depth: 0,
      }),
    ).rejects.toMatchObject({ status: 404 });
    await payload.update({
      collection: 'subscriptions',
      id: id(refs, 'subscriptions'),
      overrideAccess: true,
      data: {
        currentPeriodStart: new Date(Date.now() - 7_200_000).toISOString(),
        currentPeriodEnd: new Date(Date.now() - 3_600_000).toISOString(),
      },
    });
    await expect(
      payload.findByID({
        collection: 'threads',
        id: threadId,
        user: adultFan,
        overrideAccess: false,
      }),
    ).rejects.toMatchObject({ status: 404 });
  }, 30_000);
});

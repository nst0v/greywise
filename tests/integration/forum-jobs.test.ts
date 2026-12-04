import { randomInt, randomUUID } from 'node:crypto';

import { createLocalReq } from 'payload';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { getPayloadClient } from '@/lib/payload';
import { plainBody } from '@/modules/forum/content-threads';
import { recomputeHotScores } from '@/modules/forum/hot';
import { notifyForum } from '@/modules/forum/notifications';
import { userFactory } from '@/testing/factories/identity';

import type { User } from '@/payload-types';
import type { CollectionSlug, Payload } from 'payload';

let payload: Payload;
const records: { collection: CollectionSlug; id: number }[] = [];
let author: User;
let reader: User;
let category: number;
const remember = <T extends { id: number }>(collection: CollectionSlug, doc: T) => {
  records.push({ collection, id: doc.id });
  return doc;
};
beforeAll(async () => {
  payload = await getPayloadClient();
  author = remember(
    'users',
    await payload.create({
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      context: { skipPasswordBreachCheck: true },
      data: userFactory('ru', randomInt(10000000, 90000000), 'fan'),
    }),
  );
  reader = remember(
    'users',
    await payload.create({
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      context: { skipPasswordBreachCheck: true },
      data: userFactory('uk', randomInt(10000000, 90000000), 'fan'),
    }),
  );
  const doc = remember(
    'forumCategories',
    await payload.create({
      collection: 'forumCategories',
      overrideAccess: true,
      locale: 'ru',
      data: {
        title: 'Поговорим',
        slug: `forum-job-${randomUUID()}`,
        singleLanguage: true,
        _status: 'published',
      },
    }),
  );
  category = doc.id;
}, 30000);
afterAll(async () => {
  if (!payload) return;
  try {
    const topics = records
      .filter((record) => record.collection === 'threads')
      .map((record) => `forum:${record.id}`);
    if (topics.length)
      await payload.delete({
        collection: 'notifications',
        overrideAccess: true,
        where: { groupKey: { in: topics } },
      });
    for (const record of [...records]
      .reverse()
      .filter((record) => record.collection !== 'notifications'))
      await payload.delete({ ...record, overrideAccess: true });
  } finally {
    await payload.destroy();
  }
});
async function thread() {
  return remember(
    'threads',
    await payload.create({
      collection: 'threads',
      overrideAccess: true,
      data: {
        category,
        author: author.id,
        title: 'Голос рядом',
        body: plainBody('Голос рядом'),
        language: 'ru',
        status: 'visible',
      },
    }),
  );
}

describe('forum jobs and publication', () => {
  it('recomputes the exact hot score once for an unchanged time and data', async () => {
    const topic = await thread();
    const reply = remember(
      'posts_forum',
      await payload.create({
        collection: 'posts_forum',
        overrideAccess: true,
        data: {
          thread: topic.id,
          author: reader.id,
          body: plainBody('Мне близко'),
          status: 'visible',
          depth: 0,
        },
      }),
    );
    remember(
      'reactions',
      await payload.create({
        collection: 'reactions',
        overrideAccess: true,
        data: { user: reader.id, targetCollection: 'threads', targetId: topic.id, type: 'heart' },
      }),
    );
    remember(
      'reactions',
      await payload.create({
        collection: 'reactions',
        overrideAccess: true,
        data: {
          user: author.id,
          targetCollection: 'posts_forum',
          targetId: reply.id,
          type: 'fire',
        },
      }),
    );
    const now = new Date(Date.parse(topic.createdAt) + 2 * 3600000);
    expect(await recomputeHotScores(payload, now, undefined, topic.id)).toBe(1);
    const scored = await payload.findByID({
      collection: 'threads',
      id: topic.id,
      overrideAccess: true,
      depth: 0,
    });
    expect(scored.hotScore).toBeCloseTo((2 + 2 + 3 + 2) / 8, 10);
    expect(await recomputeHotScores(payload, now, undefined, topic.id)).toBe(0);
  });
  it('stores recipient-language reply and mention notifications once across retries', async () => {
    const topic = await thread();
    const reply = remember(
      'posts_forum',
      await payload.create({
        collection: 'posts_forum',
        overrideAccess: true,
        data: {
          thread: topic.id,
          author: author.id,
          body: plainBody(`@${reader.nickname} послушаем?`),
          markdown: `@${reader.nickname} послушаем?`,
          status: 'visible',
          depth: 0,
        },
      }),
    );
    await notifyForum(payload, 'posts_forum', reply.id);
    await notifyForum(payload, 'posts_forum', reply.id);
    const notifications = await payload.find({
      collection: 'notifications',
      overrideAccess: true,
      depth: 0,
      where: { user: { equals: reader.id }, groupKey: { equals: `forum:${topic.id}` } },
    });
    expect(notifications.docs.filter((doc) => doc.type === 'mention')).toHaveLength(1);
    expect(notifications.docs.find((doc) => doc.type === 'mention')?.payload).toMatchObject({
      locale: 'uk',
      postId: reply.id,
    });
    for (const notification of notifications.docs)
      records.push({ collection: 'notifications', id: notification.id });
    const mentions = await payload.find({
      collection: 'mentions',
      overrideAccess: true,
      depth: 0,
      where: { post: { equals: reply.id } },
    });
    for (const mention of mentions.docs) records.push({ collection: 'mentions', id: mention.id });
  });
  it('publishes one default-locale linked thread and revokes guest visibility on unpublish', async () => {
    const suffix = randomUUID();
    const source = remember(
      'news',
      await payload.create({
        collection: 'news',
        overrideAccess: true,
        locale: 'ru',
        data: {
          title: 'Новый припев',
          slug: `new-${suffix}`,
          body: plainBody('Поговорим о песне'),
          singleLanguage: true,
          _status: 'published',
        },
      }),
    );
    const linked = await payload.find({
      collection: 'threads',
      overrideAccess: true,
      depth: 0,
      where: { linkedCollection: { equals: 'news' }, linkedId: { equals: source.id } },
    });
    expect(linked.totalDocs).toBe(1);
    const topic = linked.docs[0];
    if (!topic) throw new Error('Missing published discussion');
    records.push({ collection: 'threads', id: topic.id });
    await payload.update({
      collection: 'news',
      id: source.id,
      locale: 'uk',
      overrideAccess: true,
      data: {
        title: 'Новий приспів',
        body: plainBody('Поговорімо про пісню'),
        slug: `novyi-${suffix}`,
      },
    });
    expect(
      (
        await payload.findByID({
          collection: 'threads',
          id: topic.id,
          overrideAccess: true,
          depth: 0,
        })
      ).title,
    ).toBe('Новый припев');
    const guest = await createLocalReq({}, payload);
    expect(
      (
        await payload.find({
          collection: 'threads',
          req: guest,
          overrideAccess: false,
          depth: 0,
          where: { id: { equals: topic.id } },
        })
      ).totalDocs,
    ).toBe(1);
    await payload.update({
      collection: 'news',
      id: source.id,
      overrideAccess: true,
      data: { _status: 'draft' },
    });
    expect(
      (
        await payload.find({
          collection: 'threads',
          req: guest,
          overrideAccess: false,
          depth: 0,
          where: { id: { equals: topic.id } },
        })
      ).totalDocs,
    ).toBe(0);
  });
});

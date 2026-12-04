import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { getPayloadClient } from '@/lib/payload';
import { lexicalText } from '@/testing/factories/content';
import { userFactory } from '@/testing/factories/identity';

import type { Payload, Where } from 'payload';

let payload: Payload;
const ids: number[] = [];
const artists: number[] = [];
beforeAll(async () => {
  payload = await getPayloadClient();
}, 30000);
afterAll(async () => {
  try {
    const linked: Where[] = [];
    if (ids.length)
      linked.push({ and: [{ linkedCollection: { equals: 'posts' } }, { linkedId: { in: ids } }] });
    if (artists.length) linked.push({ author: { in: artists } });
    if (linked.length)
      await payload.delete({
        collection: 'threads',
        overrideAccess: true,
        context: { forumMutation: true },
        depth: 0,
        trash: true,
        where: { or: linked },
      });
    for (const id of ids)
      await payload.delete({
        collection: 'posts',
        id,
        overrideAccess: true,
        depth: 0,
        trash: true,
      });
    for (const id of artists)
      await payload.delete({
        collection: 'users',
        id,
        overrideAccess: true,
        depth: 0,
        trash: true,
      });
  } finally {
    await payload?.destroy();
  }
}, 30000);
describe('editorial publishing with real drafts', () => {
  it('requires both languages, then publishes custom Lexical blocks and translated slugs', async () => {
    const user = await payload.create({
      collection: 'users',
      overrideAccess: true,
      context: { skipPasswordBreachCheck: true },
      disableVerificationEmail: true,
      depth: 0,
      data: userFactory('ru', Date.now(), 'artist'),
    });
    artists.push(user.id);
    const suffix = randomUUID();
    const body = lexicalText('Из записной книжки');
    body.root.children.push({
      type: 'block',
      version: 2,
      fields: { blockType: 'callout', title: 'На полях', text: 'Здесь можно остановиться.' },
    });
    const post = await payload.create({
      collection: 'posts',
      locale: 'ru',
      overrideAccess: false,
      user,
      data: { title: 'Письмо', slug: `letter-${suffix}`, body, author: user.id, _status: 'draft' },
    });
    ids.push(post.id);
    await expect(
      payload.update({
        collection: 'posts',
        id: post.id,
        locale: 'ru',
        overrideAccess: false,
        user,
        data: { _status: 'published' },
      }),
    ).rejects.toMatchObject({ status: 400 });
    await payload.update({
      collection: 'posts',
      id: post.id,
      locale: 'uk',
      overrideAccess: false,
      user,
      data: {
        title: 'Лист',
        slug: `lyst-${suffix}`,
        body: lexicalText('Кілька рядків із записника'),
        _status: 'draft',
      },
    });
    const published = await payload.update({
      collection: 'posts',
      id: post.id,
      locale: 'ru',
      overrideAccess: false,
      user,
      data: { _status: 'published' },
    });
    expect(published._status).toBe('published');
    expect(published.body.root.children.some((node) => node.type === 'block')).toBe(true);
    expect(
      (
        await payload.findByID({
          collection: 'posts',
          id: post.id,
          locale: 'uk',
          fallbackLocale: false,
          overrideAccess: false,
          depth: 0,
        })
      ).slug,
    ).toBe(`lyst-${suffix}`);
  }, 30000);
});

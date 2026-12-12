import { randomInt } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { publishBilingualPost } from '@/modules/admin-center/publication';
import { requireRole } from '@/modules/auth/guards';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession } from '../helpers/auth-session';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
let artist: User;
const posts: number[] = [];
const index = randomInt(100_000_000, 900_000_000);
beforeAll(async () => {
  payload = await getPayloadClient();
  artist = await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context: { skipPasswordBreachCheck: true },
    data: userFactory('ru', index, 'artist'),
  });
});
afterAll(async () => {
  if (!payload) return;
  try {
    for (const id of posts)
      await payload.delete({ collection: 'posts', id, overrideAccess: true, trash: true });
    if (artist) {
      await payload.delete({
        collection: 'threads',
        overrideAccess: true,
        context: { forumMutation: true },
        where: { author: { equals: artist.id } },
      });
      await payload.delete({
        collection: 'authAuditLogs',
        overrideAccess: true,
        where: { user: { equals: artist.id } },
      });
      await payload.delete({ collection: 'users', overrideAccess: true, id: artist.id });
    }
  } finally {
    await payload.destroy();
  }
});
describe('real bilingual quick publication', () => {
  it('publishes the independently saved Russian and Ukrainian versions together', async () => {
    const marker = String(index);
    const session = await issueFixtureSession(payload, artist, false, new Headers());
    const headers = new Headers({
      cookie: session.cookie.split(';')[0] ?? '',
      origin: env.NEXT_PUBLIC_SITE_URL,
    });
    const { user } = await requireRole(headers, ['artist']);
    const result = await publishBilingualPost(
      payload,
      user,
      {
        collection: 'posts',
        series: 'stories',
        format: 'backstage',
        ru: { title: `Письмо ${marker}`, body: 'Покажу, что осталось за кадром.' },
        uk: { title: `Лист ${marker}`, body: 'Зазирнімо за лаштунки зйомок.' },
      },
      headers,
    );
    posts.push(result.id);
    for (const [locale, title] of [
      ['ru', `Письмо ${marker}`],
      ['uk', `Лист ${marker}`],
    ] as const) {
      const doc = await payload.findByID({
        collection: 'posts',
        id: result.id,
        locale,
        fallbackLocale: false,
        overrideAccess: false,
        user: artist,
        depth: 0,
      });
      expect(doc.title).toBe(title);
      expect(doc._status).toBe('published');
      expect(doc.singleLanguage).toBe(false);
    }
    await payload.update({
      collection: 'posts',
      id: result.id,
      user: artist,
      overrideAccess: false,
      data: { deletedAt: new Date().toISOString() },
    });
    expect(
      (
        await payload.find({
          collection: 'posts',
          overrideAccess: false,
          where: { id: { equals: result.id } },
          depth: 0,
        })
      ).totalDocs,
    ).toBe(0);
    const discussion = await payload.find({
      collection: 'threads',
      overrideAccess: true,
      where: { linkedCollection: { equals: 'posts' }, linkedId: { equals: result.id } },
      depth: 0,
      limit: 1,
    });
    expect(discussion.docs[0]?.linkedPublished).toBe(false);
    await payload.update({
      collection: 'posts',
      id: result.id,
      user: artist,
      overrideAccess: false,
      trash: true,
      data: { deletedAt: null },
    });
    expect(
      (
        await payload.findByID({
          collection: 'posts',
          id: result.id,
          overrideAccess: false,
          depth: 0,
        })
      )._status,
    ).toBe('published');
    expect(
      (
        await payload.findByID({
          collection: 'threads',
          id: discussion.docs[0]?.id ?? 0,
          overrideAccess: true,
          depth: 0,
        })
      ).linkedPublished,
    ).toBe(true);
  });
  it('keeps a pinned VIP post private and saves the teasers and series for both languages', async () => {
    const ru = {
      title: `Плёнка ${index}`,
      excerpt: 'Несколько кадров из поездки.',
      body: 'Текст для подписчиков.',
    };
    const uk = {
      title: `Плівка ${index}`,
      excerpt: 'Світлини з подорожі.',
      body: 'Для тих, хто має підписку.',
    };
    const { id } = await publishBilingualPost(payload, artist, {
      collection: 'posts',
      ru,
      uk,
      minLevel: 1,
      pinned: true,
      format: 'photo',
      series: 'week',
    });
    posts.push(id);
    for (const [locale, text] of [
      ['ru', ru],
      ['uk', uk],
    ] as const) {
      const doc = await payload.findByID({
        collection: 'posts',
        id,
        user: artist,
        locale,
        fallbackLocale: false,
        overrideAccess: false,
        depth: 0,
      });
      expect(doc).toMatchObject({
        title: text.title,
        excerpt: text.excerpt,
        minLevel: 1,
        pinned: true,
        format: 'photo',
        series: 'week',
        _status: 'published',
      });
      const guest = await payload.find({
        collection: 'posts',
        locale,
        fallbackLocale: false,
        overrideAccess: false,
        where: { id: { equals: id } },
        depth: 0,
      });
      expect(guest.totalDocs).toBe(0);
    }
  });
  it('denies moderators and incomplete translations before writing', async () => {
    await expect(
      publishBilingualPost(payload, { ...artist, roles: ['moderator'] }, {}),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      publishBilingualPost(payload, artist, {
        collection: 'posts',
        ru: { title: 'Письмо', body: 'Текст' },
      }),
    ).rejects.toMatchObject({ status: 400 });
  });
});

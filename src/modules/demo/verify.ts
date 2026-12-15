import 'server-only';

import assert from 'node:assert/strict';

import { HeadObjectCommand } from '@aws-sdk/client-s3';
import { sql } from '@payloadcms/db-postgres';

import { env } from '@/lib/env';
import { getStorage } from '@/lib/s3';
import { listFanCities } from '@/modules/fan-creations/map';

import { conversations } from './channel-comments';

import type { CollectionSlug, Payload } from 'payload';

export const demoCounts: Partial<Record<CollectionSlug, number>> = {
  users: 304,
  albums: 2,
  tracks: 12,
  videos: 11,
  galleryAlbums: 2,
  galleryItems: 24,
  events: 7,
  products: 13,
  posts: 30,
  polls: 3,
  pollVotes: 400,
  chatMessages: 4,
  fanQuestions: 4,
  questionAnswers: 1,
  questionLikes: 19,
  news: 5,
  courses: 3,
  reels: 12,
  threads: 57,
  posts_forum: 400 + conversations.reduce((sum, c) => sum + c.messages.length, 0),
  fanUploads: 100,
  contests: 2,
  contestVotes: 130,
  subscriptions: 25,
  payments: 33,
  courseEnrollments: 8,
  reports: 5,
  analyticsVisitors: 1800,
  pageViews: 1080,
};

export async function assertDemoDataset(payload: Payload) {
  for (const [collection, expected] of Object.entries(demoCounts)) {
    const result = await payload.count({
      collection: collection as CollectionSlug,
      overrideAccess: true,
      where: { demo: { equals: true } },
    });
    assert.equal(result.totalDocs, expected, `Demo count: ${collection}`);
  }
  const [fans, artists, moderators, ukThreads, vipGallery, videos] = await Promise.all([
    payload.count({
      collection: 'users',
      overrideAccess: true,
      where: { demo: { equals: true }, roles: { contains: 'fan' } },
    }),
    payload.count({
      collection: 'users',
      overrideAccess: true,
      where: { demo: { equals: true }, roles: { contains: 'artist' } },
    }),
    payload.count({
      collection: 'users',
      overrideAccess: true,
      where: { demo: { equals: true }, roles: { contains: 'moderator' } },
    }),
    payload.count({
      collection: 'threads',
      overrideAccess: true,
      where: { demo: { equals: true }, language: { equals: 'uk' } },
    }),
    payload.count({
      collection: 'galleryItems',
      overrideAccess: true,
      where: { demo: { equals: true }, minLevel: { greater_than: 0 } },
    }),
    payload.count({
      collection: 'fanUploads',
      overrideAccess: true,
      where: { demo: { equals: true }, kind: { equals: 'video' } },
    }),
  ]);
  assert.equal(fans.totalDocs, 300);
  assert.equal(artists.totalDocs, 1);
  assert.equal(moderators.totalDocs, 3);
  assert.equal(ukThreads.totalDocs, 0);
  assert.equal(vipGallery.totalDocs, 12);
  assert.equal(videos.totalDocs, 40);
  const cities = await listFanCities('ru');
  assert.equal(cities.length, 30, 'Thirty distinct city points, each with at least three authors');
  for (const [collection, Bucket] of [
    ['media', env.S3_BUCKET_MEDIA],
    ['privateMedia', env.S3_BUCKET_PRIVATE],
  ] as const) {
    const files = await payload.find({
      collection,
      overrideAccess: true,
      depth: 0,
      limit: 500,
      where: { demo: { equals: true } },
    });
    for (const file of files.docs) {
      assert.ok(file.filename, 'Demo file must have a stored filename');
      const object = await getStorage().send(new HeadObjectCommand({ Bucket, Key: file.filename }));
      assert.ok((object.ContentLength ?? 0) > 0, `Missing demo object: ${file.filename}`);
    }
  }
  const dates = await payload.db.drizzle.execute(
    sql`SELECT count(DISTINCT date::date)::int AS days FROM page_views WHERE demo=true`,
  );
  assert.equal(dates.rows[0]?.days, 60);
  for (const collection of [
    'albums',
    'tracks',
    'videos',
    'galleryAlbums',
    'galleryItems',
    'events',
    'posts',
    'news',
    'courses',
    'reels',
    'products',
    'contests',
  ] as const) {
    for (const locale of ['ru', 'uk'] as const) {
      const docs = await payload.find({
        collection,
        locale,
        fallbackLocale: false,
        overrideAccess: true,
        depth: 0,
        limit: 100,
        where: { demo: { equals: true } },
      });
      for (const doc of docs.docs) {
        const value = 'title' in doc ? doc.title : 'caption' in doc ? doc.caption : '';
        assert.ok(value, `Missing ${locale} text in ${collection}/${doc.id}`);
        if (locale === 'uk') assert.doesNotMatch(value, /[ыэъё]/iu);
      }
    }
  }
  const course = await payload.find({
    collection: 'courses',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { demo: { equals: true }, slug: { equals: 'demo-voice-room' } },
  });
  assert.equal(course.docs[0]?.episodes?.length, 9);
  assert.equal(course.docs[0]?.tariffs?.length, 3);
}

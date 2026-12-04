import { execFileSync } from 'node:child_process';

import { ListObjectsV2Command } from '@aws-sdk/client-s3';
import { sql } from '@payloadcms/db-postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getStorage } from '@/lib/s3';
import { purgeDemo } from '@/modules/demo/purge';
import { assertDemoDataset } from '@/modules/demo/verify';
import { plainBody } from '@/modules/forum/content-threads';

import type { CollectionSlug, Payload } from 'payload';

// This suite intentionally deletes the complete presentation: only a disposable copy is eligible.
const disposable = new URL(env.DATABASE_URI).pathname === '/greywiese_demo_purge_copy';
let payload: Payload;
async function snapshot() {
  const result: Record<string, unknown> = {};
  for (const [slug, value] of Object.entries(payload.collections)) {
    if (!value.config.fields.some((field) => 'name' in field && field.name === 'demo')) continue;
    const docs = await payload.find({
      collection: slug as CollectionSlug,
      overrideAccess: true,
      depth: 0,
      locale: 'all',
      trash: true,
      limit: 1000,
      sort: 'id',
      where: { demo: { not_equals: true } },
    });
    result[slug] = docs.docs.map((doc) => {
      if (slug !== 'forumCategories') return doc;
      const {
        threadsCount: _threads,
        postsCount: _posts,
        lastPostAt: _last,
        ...rest
      } = doc as unknown as Record<string, unknown>;
      return rest;
    });
  }
  return result;
}

describe.skipIf(!disposable)('purge on a disposable presentation database copy', () => {
  beforeAll(async () => {
    payload = await getPayloadClient();
  }, 30000);
  afterAll(async () => {
    if (payload) await payload.destroy();
  }, 30000);
  it('starts with the full graph and preserves all non-demo documents after two purges', async () => {
    await assertDemoDataset(payload);
    const before = await snapshot();
    const admin = await payload.find({
      collection: 'users',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { demo: { not_equals: true }, roles: { contains: 'admin' } },
    });
    const real = admin.docs[0];
    const avatar = await payload.find({
      collection: 'media',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { demo: { equals: true } },
    });
    if (!real || !avatar.docs[0]) throw new Error('Missing copy fixtures');
    const demoReplies = await payload.find({
      collection: 'posts_forum',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { demo: { equals: true }, depth: { equals: 0 } },
    });
    const parent = demoReplies.docs[0];
    if (!parent) throw new Error('Missing demo reply');
    const realReply = await payload.create({
      collection: 'posts_forum',
      overrideAccess: true,
      depth: 0,
      context: { demoSeed: true },
      data: {
        demo: false,
        author: real.id,
        thread: typeof parent.thread === 'number' ? parent.thread : parent.thread.id,
        parent: parent.id,
        depth: 1,
        status: 'visible',
        body: plainBody('Ordinary test reply; it must survive a refused purge.'),
      },
    });
    await expect(purgeDemo(payload)).rejects.toThrow(/non-demo posts_forum references demo/u);
    expect(
      (
        await payload.findByID({
          collection: 'posts_forum',
          id: realReply.id,
          overrideAccess: true,
          depth: 0,
        })
      ).demo,
    ).toBe(false);
    await payload.delete({
      collection: 'posts_forum',
      id: realReply.id,
      overrideAccess: true,
      context: { demoSeed: true },
    });

    await payload.update({
      collection: 'users',
      id: real.id,
      overrideAccess: true,
      depth: 0,
      data: { avatar: avatar.docs[0].id },
    });
    await expect(purgeDemo(payload)).rejects.toThrow(/non-demo users references demo media/u);
    const untouched = await payload.count({
      collection: 'users',
      overrideAccess: true,
      where: { demo: { equals: true } },
    });
    expect(untouched.totalDocs).toBe(304);
    // Restore only the test's own link; preserve the real user's timestamp too.
    await payload.db.drizzle.execute(
      sql`UPDATE users SET avatar_id=${typeof real.avatar === 'number' ? real.avatar : (real.avatar?.id ?? null)},updated_at=${real.updatedAt} WHERE id=${real.id}`,
    );
    await expect(
      payload.create({
        collection: 'postCategories',
        overrideAccess: true,
        data: { title: 'Marker spoof', slug: 'marker-spoof', demo: true },
      }),
    ).rejects.toThrow();
    const pageRow = await payload.db.drizzle.execute(
      sql`SELECT id,body FROM pages_locales WHERE _locale='ru' ORDER BY id LIMIT 1`,
    );
    const page = pageRow.rows[0];
    const course = await payload.find({
      collection: 'courses',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { demo: { equals: true } },
    });
    if (!page || typeof page.id !== 'number' || !course.docs[0])
      throw new Error('Missing JSON reference fixtures');
    await payload.db.drizzle.execute(
      sql`UPDATE pages_locales SET body=${JSON.stringify({ root: { type: 'root', children: [{ type: 'block', fields: { blockType: 'courseCTA', course: course.docs[0].id } }] } })}::jsonb WHERE id=${page.id}`,
    );
    await expect(purgeDemo(payload)).rejects.toThrow(
      /non-demo pages_locales.body embeds demo content/u,
    );
    await payload.db.drizzle.execute(
      sql`UPDATE pages_locales SET body=${JSON.stringify(page.body)}::jsonb WHERE id=${page.id}`,
    );
    execFileSync(
      process.execPath,
      [
        '--loader=./tests/helpers/server-only-loader.mjs',
        '--import=tsx',
        'scripts/demo.ts',
        'purge',
      ],
      { timeout: 120000, stdio: 'pipe' },
    );
    expect(await snapshot()).toEqual(before);
    for (const slug of Object.keys(before))
      expect(
        (
          await payload.count({
            collection: slug as CollectionSlug,
            overrideAccess: true,
            where: { demo: { equals: true } },
          })
        ).totalDocs,
      ).toBe(0);
    for (const Bucket of [env.S3_BUCKET_MEDIA, env.S3_BUCKET_PRIVATE]) {
      const remaining = await getStorage().send(new ListObjectsV2Command({ Bucket, MaxKeys: 1 }));
      expect(remaining.KeyCount).toBe(0);
    }
    const versions = await payload.db.drizzle.execute(
      sql`SELECT count(*)::int AS count FROM _posts_v WHERE version_demo=true`,
    );
    expect(versions.rows[0]?.count).toBe(0);
    const totals = await payload.db.drizzle.execute(
      sql`SELECT sum(threads_count)::int AS threads,sum(posts_count)::int AS posts FROM forum_categories`,
    );
    expect(totals.rows[0]).toEqual({ threads: 0, posts: 0 });
    await purgeDemo(payload);
    expect(await snapshot()).toEqual(before);
  }, 180000);
});

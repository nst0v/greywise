import 'server-only';

import { PutObjectCommand } from '@aws-sdk/client-s3';
import sharp from 'sharp';

import { env } from '@/lib/env';
import { getStorage } from '@/lib/s3';

import { placeholderImage, placeholderVideo, uploadFile } from './assets';
import { demoTexts } from './seed-accounts';
import { demoContext } from './writer';

import type { Payload } from 'payload';

export function isExampleImage(doc: {
  demo?: boolean | null;
  filename?: string | null;
  width?: number | null;
  height?: number | null;
}) {
  return (
    (doc.demo === true &&
      /^demo-[\da-f-]{36}-(?:art|avatar|vip)-\d+\.webp$/u.test(doc.filename ?? '')) ||
    (/^demo-media-(?:ru|uk)-\d+\.png$/u.test(doc.filename ?? '') &&
      doc.width === 24 &&
      doc.height === 24)
  );
}

export function isExampleFanKey(key: string) {
  return /^fans\/processed\/demo-[\da-f-]{36}\/\d+\/(?:paper\.webp|motion\.mp4)$/u.test(key);
}

export async function replaceExampleImages(payload: Payload) {
  let images = 0;
  let objects = 0;
  for (const collection of ['media', 'privateMedia'] as const) {
    let page = 1;
    let next = true;
    while (next) {
      const result = await payload.find({
        collection,
        locale: 'ru',
        overrideAccess: true,
        depth: 0,
        limit: 50,
        page,
        sort: 'id',
        where: {
          and: [
            { mimeType: { in: ['image/webp', 'image/png'] } },
            { or: [{ demo: { equals: true } }, { filename: { contains: 'demo-media-' } }] },
          ],
        },
      });
      for (const doc of result.docs) {
        if (!isExampleImage(doc) || !doc.filename) continue;
        const scale = Math.max(1, 720 / (doc.width || 720));
        const width = Math.round((doc.width || 720) * scale);
        const height = Math.round((doc.height || 900) * scale);
        let data = await placeholderImage(width, height);
        if (doc.mimeType === 'image/png') data = await sharp(data).png().toBuffer();
        await payload.update({
          collection,
          id: doc.id,
          locale: 'ru',
          overrideAccess: true,
          overwriteExistingFiles: true,
          depth: 0,
          context: { ...demoContext },
          data: {
            alt: demoTexts.ru.artAlt,
            ...(collection === 'privateMedia' ? { blurhash: null } : {}),
          },
          file: uploadFile(data, doc.filename, doc.mimeType ?? 'image/webp'),
        });
        await payload.update({
          collection,
          id: doc.id,
          locale: 'uk',
          overrideAccess: true,
          depth: 0,
          context: { ...demoContext },
          data: { alt: demoTexts.uk.artAlt },
        });
        images++;
      }
      next = result.hasNextPage;
      page++;
    }
  }
  const image = await placeholderImage();
  const video = await placeholderVideo();
  let page = 1;
  let next = true;
  while (next) {
    const result = await payload.find({
      collection: 'fanUploads',
      overrideAccess: true,
      depth: 0,
      limit: 50,
      page,
      sort: 'id',
      where: { demo: { equals: true } },
    });
    for (const doc of result.docs) {
      const variants =
        doc.variants && typeof doc.variants === 'object' ? Object.values(doc.variants) : [];
      const keys = new Set([doc.originalKey, doc.processedKey, doc.posterKey, ...variants]);
      for (const key of keys) {
        if (typeof key !== 'string') continue;
        if (!isExampleFanKey(key)) throw new Error('Refusing to overwrite a non-demo fan object.');
        const isVideo = key.endsWith('.mp4');
        await getStorage().send(
          new PutObjectCommand({
            Bucket: env.S3_BUCKET_PRIVATE,
            Key: key,
            Body: isVideo ? video : image,
            ContentType: isVideo ? 'video/mp4' : 'image/webp',
            CacheControl: 'private, no-store',
          }),
        );
        objects++;
      }
      await payload.update({
        collection: 'fanUploads',
        id: doc.id,
        overrideAccess: true,
        depth: 0,
        context: { ...demoContext },
        data: { blurhash: null },
      });
    }
    next = result.hasNextPage;
    page++;
  }
  return { images, objects };
}

import 'server-only';

import { createHash } from 'node:crypto';

import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import sharp from 'sharp';

import { env } from '@/lib/env';
import { getStorage } from '@/lib/s3';

import { placeholderVideo, readDemoPhoto, uploadFile } from './assets';
import { ru } from './content.ru';
import { uk } from './content.uk';
import { demoPhoto, fanPhotoCaption, photoAlt } from './photos';
import { demoContext } from './writer';

import type { Locale } from '@/i18n/config';
import type { Payload } from 'payload';

const batch = '[a-f\\d]{8}-(?:[a-f\\d]{4}-){3}[a-f\\d]{12}';
const demoImage = new RegExp(`^demo-${batch}-(art|avatar|vip)-(\\d+)\\.webp$`, 'u');
const fanKey = new RegExp(
  `^fans/processed/demo-${batch}/(\\d{1,2})/(?:paper\\.webp|motion\\.mp4)$`,
  'u',
);
const factoryImage = /^demo-media-(?:ru|uk)-(\d+)\.png$/u;

export function isExampleImage(doc: {
  demo?: boolean | null;
  filename?: string | null;
  width?: number | null;
  height?: number | null;
}) {
  const filename = doc.filename ?? '';
  return (
    (doc.demo === true && demoImage.test(filename)) ||
    (factoryImage.test(filename) && doc.width === 24 && doc.height === 24)
  );
}

export function isExampleFanKey(key: string) {
  return fanKey.test(key);
}

// Original seed bytes, including both the raw fan files and Payload's WebP re-encodes.
// A demo record can have been edited in the CMS without changing its filename.
const oldImages = new Set([
  '33df0f542c328728d94ab4f862ddff2ca79d8c27e312785ab84cc5ced757599d',
  '8fd22fe6a274aa2cbb6084b6a8205d61e448220671da6b089b5d010e2068d93f',
  '9391f6e4f74cd36b8498a50df505152e1fe59943750eb2c7f6f3600414c86532',
  '8e8f2a23c97cca7071e9cd531ace0198c65480d843c5b9842c605d45c359b813',
  'eda044f735b7f751fae883b1c9f277afd38c6d49de2f2528ee6f513ef9ee45ae',
  'bbf5ffa67dab4845b041b83aa0de9b9e5a209ba6d61483b9edb8e2a3d823ef30',
]);
const oldVideo = '1b185f700b87f804a73709a2974113c41d2047740b832b7c0f26738006fd96bb';
const oldPng = '88af7e7c84d2373551e8c48350bc34b75ae0ddab462dbcf8f9793326b2840e24';

export function originalFixture(key: string, data: Uint8Array) {
  const digest = createHash('sha256').update(data).digest('hex');
  if (key.endsWith('.mp4')) return digest === oldVideo;
  if (key.endsWith('.png')) return digest === oldPng;
  return oldImages.has(digest);
}

async function oldObject(Bucket: string, Key: string) {
  // All old examples are smaller than 5 KiB. Bound reads even for a replaced video.
  const object = await getStorage().send(
    new GetObjectCommand({ Bucket, Key, Range: 'bytes=0-5119' }),
  );
  const bytes = await object.Body?.transformToByteArray();
  return bytes && originalFixture(Key, bytes) ? object.ETag : undefined;
}

function localized(value: unknown, locale: Locale): unknown {
  return value && typeof value === 'object' ? Reflect.get(value, locale) : undefined;
}

const oldAlt = {
  ru: ['пример карточки', 'Учебное изображение без людей'],
  uk: ['приклад картки', 'Навчальне зображення без людей'],
};

export async function replaceExampleImages(payload: Payload) {
  let images = 0;
  let objects = 0;
  for (const collection of ['media', 'privateMedia'] as const) {
    let page = 1;
    let next = true;
    const bucket = collection === 'media' ? env.S3_BUCKET_MEDIA : env.S3_BUCKET_PRIVATE;
    while (next) {
      const result = await payload.find({
        collection,
        locale: 'all',
        fallbackLocale: false,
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
        const match = demoImage.exec(doc.filename);
        const kind = match?.[1] === 'vip' ? 'vip' : match?.[1] === 'avatar' ? 'avatar' : 'art';
        if ((kind === 'vip') !== (collection === 'privateMedia')) continue;
        const photo = demoPhoto(Number(match?.[2] ?? factoryImage.exec(doc.filename)?.[1]), kind);
        if (!(await oldObject(bucket, doc.filename))) continue;
        let data = await readDemoPhoto(photo, kind === 'avatar');
        const png = doc.filename.endsWith('.png');
        if (png) data = await sharp(data).png().toBuffer();
        for (const locale of ['ru', 'uk'] as const) {
          const alt = localized(doc.alt, locale);
          const caption = 'caption' in doc ? localized(doc.caption, locale) : undefined;
          const originalCaption = (locale === 'ru' ? ru : uk).captions.some(
            (text) => text === caption,
          );
          const updateAlt = !alt || oldAlt[locale].some((text) => text === alt);
          if (locale === 'uk' && !updateAlt && !originalCaption) continue;
          await payload.update({
            collection,
            id: doc.id,
            locale,
            overrideAccess: true,
            overwriteExistingFiles: true,
            depth: 0,
            context: { ...demoContext },
            data: {
              ...(updateAlt ? { alt: photoAlt(photo, locale) } : {}),
              ...(originalCaption ? { caption: null } : {}),
              ...(collection === 'privateMedia' ? { blurhash: null } : {}),
            },
            ...(locale === 'ru'
              ? { file: uploadFile(data, doc.filename, png ? 'image/png' : 'image/webp') }
              : {}),
          });
        }
        images++;
      }
      next = result.hasNextPage;
      page++;
    }
  }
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
      if (!doc.demo || !doc.posterKey || !isExampleFanKey(doc.posterKey)) continue;
      const variants =
        doc.variants && typeof doc.variants === 'object' ? Object.values(doc.variants) : [];
      const keys = new Set([doc.originalKey, doc.processedKey, doc.posterKey, ...variants]);
      const prefix = doc.posterKey.slice(0, -'paper.webp'.length);
      if ([...keys].some((key) => key !== prefix + 'paper.webp' && key !== prefix + 'motion.mp4'))
        continue;
      const index = Number(fanKey.exec(doc.posterKey)?.[1]);
      let changed = false;
      for (const key of keys) {
        if (typeof key !== 'string' || !isExampleFanKey(key)) continue;
        const etag = await oldObject(env.S3_BUCKET_PRIVATE, key);
        if (!etag) continue;
        const isVideo = key.endsWith('.mp4');
        const body = isVideo ? video : await readDemoPhoto(demoPhoto(index));
        if (originalFixture(key, body)) continue;
        await getStorage().send(
          new PutObjectCommand({
            Bucket: env.S3_BUCKET_PRIVATE,
            Key: key,
            IfMatch: etag,
            Body: body,
            ContentType: isVideo ? 'video/mp4' : 'image/webp',
            CacheControl: 'private, no-store',
          }),
        );
        if (!isVideo) changed = true;
        objects++;
      }
      if (!changed) continue;
      const caption =
        doc.kind === 'image' && doc.caption
          ? fanPhotoCaption(index, doc.language === 'uk' ? 'uk' : 'ru', doc.caption)
          : doc.caption;
      if (!doc.blurhash && caption === doc.caption) continue;
      await payload.update({
        collection: 'fanUploads',
        id: doc.id,
        overrideAccess: true,
        depth: 0,
        context: { ...demoContext },
        data: { blurhash: null, ...(caption ? { caption } : {}) },
      });
    }
    next = result.hasNextPage;
    page++;
  }
  return { images, objects };
}

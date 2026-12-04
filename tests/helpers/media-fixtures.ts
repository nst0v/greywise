import { randomInt, randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';
import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';
import { userFactory } from '@/testing/factories/identity';
import { factoryUpload } from '@/testing/factories/media';

import { issueFixtureSession as issueSession } from './auth-session';

import type { CollectionSlug, Payload } from 'payload';

export async function createProtectedMediaFixtures(payload: Payload) {
  const database = new URL(env.DATABASE_URI);
  if (
    env.NODE_ENV === 'production' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(database.hostname)
  )
    throw new Error('Protected media fixtures require a local test database.');
  const records: { collection: CollectionSlug; id: number }[] = [];
  const runId = randomUUID();
  const publish = {
    _status: 'published' as const,
    publishedAt: new Date(Date.now() - 3_600_000).toISOString(),
    singleLanguage: true,
  };
  const headers = () => new Headers({ origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin });
  function remember<T extends { id: number }>(collection: CollectionSlug, document: T): T {
    records.push({ collection, id: document.id });
    return document;
  }
  try {
    const index = randomInt(100_000_000, 900_000_000);
    const fan = remember(
      'users',
      await payload.create({
        collection: 'users',
        overrideAccess: true,
        disableVerificationEmail: true,
        context: { skipPasswordBreachCheck: true },
        data: userFactory('ru', index),
      }),
    );
    const vip = remember(
      'users',
      await payload.create({
        collection: 'users',
        overrideAccess: true,
        disableVerificationEmail: true,
        context: { skipPasswordBreachCheck: true },
        data: userFactory('ru', index + 1),
      }),
    );
    const plan = remember(
      'plans',
      await payload.create({
        collection: 'plans',
        overrideAccess: true,
        data: {
          code: `media-test-${runId}`,
          name: 'Проверка доступа',
          level: 2,
          isActive: true,
          prices: [
            { currency: 'RUB', interval: 'month', amount: 10000 },
            { currency: 'UAH', interval: 'month', amount: 5000 },
          ],
        },
      }),
    );
    const editor = remember(
      'users',
      await payload.create({
        collection: 'users',
        overrideAccess: true,
        disableVerificationEmail: true,
        context: { skipPasswordBreachCheck: true },
        data: userFactory('ru', index + 2, 'artist'),
      }),
    );
    const subscription = remember(
      'subscriptions',
      await payload.create({
        collection: 'subscriptions',
        overrideAccess: true,
        data: {
          user: vip.id,
          plan: plan.id,
          status: 'active',
          provider: 'fake',
          interval: 'month',
          providerSubscriptionId: runId,
          currentPeriodStart: new Date(Date.now() - 60_000).toISOString(),
          currentPeriodEnd: new Date(Date.now() + 3_600_000).toISOString(),
          currency: 'RUB',
          amount: 10000,
        },
      }),
    );
    const wav = await factoryUpload('privateMedia', 'ru', index);
    if (!wav) throw new Error('Missing generated audio fixture');
    const data = Buffer.alloc(44 + 90 * 8000 * 2);
    wav.data.copy(data, 0, 0, 44);
    data.writeUInt32LE(data.length - 8, 4);
    data.writeUInt32LE(data.length - 44, 40);
    const audio = remember(
      'privateMedia',
      await payload.create({
        collection: 'privateMedia',
        overrideAccess: true,
        data: { alt: 'Запись тишины для проверки' },
        file: { ...wav, data, size: data.length, name: `protected-${runId}.wav` },
      }),
    );
    const image = await sharp({
      create: { width: 400, height: 600, channels: 3, background: { r: 233, g: 228, b: 220 } },
    })
      .png()
      .toBuffer();
    const photo = remember(
      'privateMedia',
      await payload.create({
        collection: 'privateMedia',
        overrideAccess: true,
        data: { alt: 'Изображение без людей для проверки' },
        file: {
          data: image,
          name: `protected-${runId}.png`,
          mimetype: 'image/png',
          size: image.length,
        },
      }),
    );
    const album = remember(
      'albums',
      await payload.create({
        collection: 'albums',
        overrideAccess: true,
        locale: 'ru',
        data: {
          ...publish,
          title: 'Проверка релиза',
          slug: `media-test-${runId}`,
          type: 'single',
          isPublished: true,
        },
      }),
    );
    const track = remember(
      'tracks',
      await payload.create({
        collection: 'tracks',
        overrideAccess: true,
        locale: 'ru',
        data: {
          ...publish,
          album: album.id,
          title: 'Проверка песни',
          slug: `track-${runId}`,
          audio: audio.id,
          duration: 90,
          minLevel: 2,
        },
      }),
    );
    const gallery = remember(
      'galleryAlbums',
      await payload.create({
        collection: 'galleryAlbums',
        overrideAccess: true,
        locale: 'ru',
        data: { ...publish, title: 'Проверка фотоальбома', slug: `gallery-${runId}` },
      }),
    );
    const item = remember(
      'galleryItems',
      await payload.create({
        collection: 'galleryItems',
        overrideAccess: true,
        locale: 'ru',
        data: {
          ...publish,
          album: gallery.id,
          photo: { relationTo: 'privateMedia', value: photo.id },
          caption: 'Закрытая фотография',
          minLevel: 2,
        },
      }),
    );
    const fanCookie = (await issueSession(payload, fan, false, headers())).cookie;
    const vipCookie = (await issueSession(payload, vip, false, headers())).cookie;
    await payload.update({
      collection: 'albums',
      id: album.id,
      locale: 'uk',
      overrideAccess: true,
      data: { title: 'Перевірка релізу', slug: `media-test-uk-${runId}` },
    });
    await payload.update({
      collection: 'tracks',
      id: track.id,
      locale: 'uk',
      overrideAccess: true,
      data: { title: 'Перевірка пісні', slug: `track-uk-${runId}` },
    });
    return {
      records,
      fanId: fan.id,
      vipId: vip.id,
      fanCookie,
      vipCookie,
      editorCookie: (await issueSession(payload, editor, false, headers())).cookie,
      albumId: album.id,
      trackId: track.id,
      galleryId: item.id,
      gallerySlug: gallery.slug,
      imageId: photo.id,
      audioId: audio.id,
      subscriptionId: subscription.id,
      privateFilename: audio.filename ?? '',
      albumSlug: album.slug,
      trackSlug: track.slug,
      ukAlbumSlug: `media-test-uk-${runId}`,
      ukTrackSlug: `track-uk-${runId}`,
    };
  } catch (error) {
    await removeProtectedMediaFixtures(payload, records);
    throw error;
  }
}
export async function removeProtectedMediaFixtures(
  payload: Payload,
  records: { collection: CollectionSlug; id: number }[],
) {
  for (const record of [...records].reverse())
    await payload.delete({ ...record, overrideAccess: true });
}
export type ProtectedMediaFixtures = Awaited<ReturnType<typeof createProtectedMediaFixtures>>;

async function runFixtureCommand() {
  const action = process.argv[2];
  const filename = process.argv[3];
  if (!filename || !['create', 'delete'].includes(action ?? ''))
    throw new Error('Expected fixture action and file.');
  const payload = await getPayloadClient();
  try {
    if (action === 'create') {
      const fixtures = await createProtectedMediaFixtures(payload);
      await writeFile(filename, JSON.stringify(fixtures), { mode: 0o600 });
    } else {
      const data: unknown = JSON.parse(await readFile(filename, 'utf8'));
      const { records } = z
        .object({
          records: z.array(z.object({ collection: z.string(), id: z.number().int().positive() })),
        })
        .parse(data);
      const allowed = new Set([
        'users',
        'plans',
        'subscriptions',
        'privateMedia',
        'albums',
        'tracks',
        'galleryAlbums',
        'galleryItems',
      ]);
      if (records.some(({ collection }) => !allowed.has(collection)))
        throw new Error('Unknown fixture collection.');
      await removeProtectedMediaFixtures(
        payload,
        records as { collection: CollectionSlug; id: number }[],
      );
    }
  } finally {
    await payload.destroy();
    getRedis().disconnect();
  }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]))
  await runFixtureCommand();

import 'server-only';

import { createLocalReq } from 'payload';
import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { badgeTransaction } from '@/modules/badges/store';
import { fanCities } from '@/modules/fan-creations/cities';
import { contentPath } from '@/modules/public-content/paths';

import { publicationInput } from './model';

import type { NotificationType } from './model';
import type { User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

type Publication = z.infer<typeof publicationInput>;

export async function queueUniqueNotification(
  payload: Payload,
  userId: number,
  type: NotificationType,
  key: string,
  data: Record<string, unknown>,
  req?: PayloadRequest,
  groupKey = key,
) {
  return badgeTransaction(
    payload,
    userId,
    async (localReq) => {
      const user = await payload.findByID({
        collection: 'users',
        id: userId,
        req: localReq,
        overrideAccess: true,
        depth: 0,
        select: { bannedAt: true, deletedAt: true, anonymizedAt: true },
      });
      if (user.bannedAt || user.deletedAt || user.anonymizedAt) return;
      const existing = await payload.count({
        collection: 'notifications',
        req: localReq,
        overrideAccess: true,
        where: { dedupeKey: { equals: key } },
      });
      if (existing.totalDocs) return;
      await payload.create({
        collection: 'notifications',
        req: localReq,
        overrideAccess: true,
        depth: 0,
        data: { user: userId, type, dedupeKey: key, groupKey, payload: z.json().parse(data) },
      });
    },
    req,
  );
}

export function sameNotificationCity(userCity: string | null | undefined, eventCity: string) {
  const normalize = (value: string) => value.trim().toLocaleLowerCase().normalize('NFKC');
  if (!userCity?.trim() || !eventCity.trim()) return false;
  const city = fanCities.find((item) =>
    [item.id, item.ru, item.uk].map(normalize).includes(normalize(userCity)),
  );
  return (city ? [city.id, city.ru, city.uk] : [userCity])
    .map(normalize)
    .includes(normalize(eventCity));
}

export async function notifyPublication(payload: Payload, input: Publication) {
  const { collection, id } = publicationInput.parse(input);
  if (collection === 'questionAnswers') {
    const { notifyAnswer } = await import('@/modules/questions/notifications');
    return notifyAnswer(payload, id);
  }
  const feature =
    collection === 'tracks' || collection === 'albums'
      ? 'music'
      : collection === 'posts'
        ? 'blog'
        : collection === 'videos'
          ? 'watch'
          : collection;
  if (!isEnabled(feature)) return;
  for (let after = 0; ;) {
    const users = await payload.find({
      collection: 'users',
      overrideAccess: true,
      depth: 0,
      limit: 100,
      sort: 'id',
      where: {
        id: { greater_than: after },
        bannedAt: { exists: false },
        deletedAt: { exists: false },
        anonymizedAt: { exists: false },
      },
    });
    for (const user of users.docs) {
      after = user.id;
      const req = await createLocalReq({ user: { ...user, collection: 'users' } }, payload);
      const result = await payload.find({
        collection,
        req,
        overrideAccess: false,
        locale: user.locale,
        fallbackLocale: false,
        depth: 0,
        limit: 1,
        where: { id: { equals: id }, _status: { equals: 'published' } },
      });
      const source = result.docs[0];
      if (!source?.slug || !source.title || ('status' in source && source.status === 'canceled'))
        continue;
      if (
        collection === 'events' &&
        (!('city' in source) || !sameNotificationCity(user.city, String(source.city)))
      )
        continue;
      const type =
        collection === 'videos'
          ? 'video'
          : collection === 'posts'
            ? 'post'
            : collection === 'events'
              ? 'event'
              : 'release';
      let albumSlug: string | undefined;
      if ('album' in source) {
        const album = await payload.find({
          collection: 'albums',
          req,
          overrideAccess: false,
          locale: user.locale,
          fallbackLocale: false,
          depth: 0,
          limit: 1,
          where: {
            id: { equals: typeof source.album === 'number' ? source.album : source.album.id },
          },
        });
        albumSlug = album.docs[0]?.slug;
        if (!albumSlug) continue;
      }
      await queueUniqueNotification(
        payload,
        user.id,
        type,
        `publication:${collection}:${id}:${user.id}`,
        {
          source: { collection, id },
          href: `/${user.locale}${contentPath(collection, source.slug, albumSlug)}`,
        },
      );
    }
    if (users.docs.length < 100) break;
  }
}

export async function forNotificationUsers(payload: Payload, run: (user: User) => Promise<void>) {
  for (let after = 0; ;) {
    const users = await payload.find({
      collection: 'users',
      overrideAccess: true,
      depth: 0,
      limit: 100,
      sort: 'id',
      where: {
        id: { greater_than: after },
        bannedAt: { exists: false },
        deletedAt: { exists: false },
        anonymizedAt: { exists: false },
      },
    });
    for (const user of users.docs) {
      after = user.id;
      await run(user);
    }
    if (users.docs.length < 100) return;
  }
}

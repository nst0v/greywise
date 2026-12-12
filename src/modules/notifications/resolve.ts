import 'server-only';

import { createLocalReq } from 'payload';
import { z } from 'zod';

import { isEditor } from '@/access';
import { isEnabled } from '@/config/features';
import { env } from '@/lib/env';
import { blocksUser, safetyIds } from '@/modules/account/safety-policy';
import { getLevel } from '@/modules/entitlements';
import { relationId } from '@/modules/payments/transaction';
import { contentPath } from '@/modules/public-content/paths';
import {
  isAppealNotification,
  resolveAppealNotification,
} from '@/modules/safety/appeal-notification';
import { dropOpensAt } from '@/modules/shop/policy';

import { renderNotificationMessage } from './render-message';

import type { Notification, User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

export const referenceSchema = z
  .object({
    source: z
      .object({
        collection: z.enum([
          'threads',
          'posts_forum',
          'fanUploads',
          'contests',
          'albums',
          'tracks',
          'videos',
          'posts',
          'events',
          'products',
          'announcements',
          'userBadges',
        ]),
        id: z.number().int().positive(),
      })
      .optional(),
    actorId: z.number().int().positive().optional(),
    threadId: z.number().int().positive().optional(),
    questionId: z.number().int().positive().optional(),
    uploadId: z.number().int().positive().optional(),
    contestId: z.number().int().positive().optional(),
    awardId: z.number().int().positive().optional(),
    postId: z.number().int().positive().nullish(),
    startsAt: z.string().optional(),
    dropAt: z.string().optional(),
    kind: z.string().optional(),
  })
  .passthrough();
const paymentDataSchema = z.object({
  kind: z.enum(['dunning0', 'dunning1', 'dunning3', 'reminder']),
  subscriptionId: z.number().int().positive(),
  periodEnd: z.string(),
});
const orderDataSchema = z.object({
  orderId: z.number().int().positive(),
  artist: z.boolean(),
  status: z.string(),
});

export async function resolveNotification(
  payload: Payload,
  req: PayloadRequest,
  user: User,
  notification: Notification,
  now = new Date(),
) {
  if (isAppealNotification(notification))
    return resolveAppealNotification(payload, req, user, notification, now);
  const refs = referenceSchema.safeParse(notification.payload ?? {});
  if (!refs.success) return null;
  if (
    (refs.data.actorId && blocksUser(user, refs.data.actorId)) ||
    (refs.data.threadId && safetyIds(user.mutedThreads).includes(refs.data.threadId))
  )
    return null;
  if (refs.data.questionId) {
    const { visibleAnswerNotices } = await import('@/modules/questions/notifications');
    if (
      !(await visibleAnswerNotices(payload, user, [refs.data.questionId])).has(refs.data.questionId)
    )
      return null;
  }
  const viewerReq = await createLocalReq(
    { user: { ...user, collection: 'users' }, req: { transactionID: req.transactionID } },
    payload,
  );
  const sources = [
    ...(refs.data.source ? [refs.data.source] : []),
    ...(refs.data.threadId ? [{ collection: 'threads' as const, id: refs.data.threadId }] : []),
    ...(refs.data.uploadId ? [{ collection: 'fanUploads' as const, id: refs.data.uploadId }] : []),
    ...(refs.data.contestId ? [{ collection: 'contests' as const, id: refs.data.contestId }] : []),
    ...(refs.data.awardId ? [{ collection: 'userBadges' as const, id: refs.data.awardId }] : []),
    ...(refs.data.postId ? [{ collection: 'posts_forum' as const, id: refs.data.postId }] : []),
  ];
  let localizedPath: string | undefined;
  for (const source of sources) {
    if (
      (['albums', 'tracks'].includes(source.collection) && !isEnabled('music')) ||
      (source.collection === 'videos' && !isEnabled('watch')) ||
      (source.collection === 'posts' && !isEnabled('blog')) ||
      (source.collection === 'events' && !isEnabled('events')) ||
      (source.collection === 'products' && !isEnabled('shop')) ||
      (source.collection === 'contests' && !isEnabled('contests')) ||
      (source.collection === 'fanUploads' && !isEnabled('fanUploads'))
    )
      return null;
    const visible = await payload.find({
      collection: source.collection,
      req: viewerReq,
      overrideAccess: false,
      locale: user.locale,
      fallbackLocale: false,
      depth: 0,
      limit: 1,
      where: { id: { equals: source.id } },
    });
    const document = visible.docs[0];
    if (!document || Reflect.get(document, 'deletedAt')) return null;
    if (source.collection === 'fanUploads' && refs.data.kind === 'fanUpload.editorPick') {
      if (
        !isEnabled('fans') ||
        !('editorPick' in document) ||
        !document.editorPick ||
        document.isAdult ||
        document.status !== 'approved' ||
        relationId(document.author) !== user.id
      )
        return null;
      localizedPath = `/fans/videos/${source.id}`;
    }
    if (source.collection === 'userBadges') {
      const owner = z
        .union([z.number(), z.object({ id: z.number() })])
        .transform((value) => (typeof value === 'number' ? value : value.id))
        .safeParse(Reflect.get(document, 'user'));
      if (!owner.success || owner.data !== user.id || Reflect.get(document, 'revokedAt'))
        return null;
    }
    if (source.collection === 'events') {
      const startsAt: unknown = Reflect.get(document, 'startsAt');
      const status: unknown = Reflect.get(document, 'status');
      if (
        status === 'canceled' ||
        (notification.type === 'eventReminder' &&
          (status !== 'scheduled' ||
            typeof startsAt !== 'string' ||
            Date.parse(startsAt) <= now.getTime() ||
            (refs.data.startsAt && refs.data.startsAt !== startsAt)))
      )
        return null;
    }
    if (source.collection === 'products') {
      if (!('isActive' in document) || !document.isActive) return null;
      if (refs.data.dropAt && Reflect.get(document, 'dropAt') !== refs.data.dropAt) return null;
      if (refs.data.kind === 'merchAvailable') {
        if (!isEnabled('shopCheckout')) return null;
        const product = await payload.findByID({
          collection: 'products',
          id: source.id,
          req,
          overrideAccess: true,
          depth: 0,
        });
        if (
          dropOpensAt(product, (await getLevel(viewerReq)) > 0) > now.getTime() ||
          !product.variants.some((variant) => variant.stock > (variant.reserved ?? 0))
        )
          return null;
      }
    }
    const slug: unknown = Reflect.get(document, 'slug');
    if (typeof slug !== 'string' || !slug) continue;
    if (source.collection === 'products') localizedPath = `/shop/p/${encodeURIComponent(slug)}`;
    if (['albums', 'tracks', 'videos', 'posts', 'events'].includes(source.collection)) {
      const collection = z
        .enum(['albums', 'tracks', 'videos', 'posts', 'events'])
        .parse(source.collection);
      let albumSlug: string | undefined;
      if (collection === 'tracks') {
        const albumId = z
          .union([z.number(), z.object({ id: z.number() })])
          .transform((value) => (typeof value === 'number' ? value : value.id))
          .safeParse(Reflect.get(document, 'album'));
        if (!albumId.success) return null;
        const album = await payload.find({
          collection: 'albums',
          req: viewerReq,
          overrideAccess: false,
          locale: user.locale,
          fallbackLocale: false,
          depth: 0,
          limit: 1,
          where: { id: { equals: albumId.data } },
        });
        albumSlug = album.docs[0]?.slug;
        if (!albumSlug) return null;
      }
      localizedPath = contentPath(collection, slug, albumSlug);
    }
  }
  let content = renderNotificationMessage(
    user.locale,
    notification.type,
    notification.payload,
    env.NEXT_PUBLIC_SITE_URL,
  );
  if (localizedPath)
    content = {
      ...content,
      href: new URL(`/${user.locale}${localizedPath}`, env.NEXT_PUBLIC_SITE_URL).toString(),
    };
  const payment = paymentDataSchema.safeParse(notification.payload);
  if (['subscription', 'renewal', 'dunning'].includes(notification.type) && payment.success) {
    const data = payment.data;
    const subscription = await payload.findByID({
      collection: 'subscriptions',
      id: data.subscriptionId,
      req,
      overrideAccess: true,
      depth: 0,
    });
    const currentEnd =
      data.kind === 'reminder'
        ? (subscription.pauseUntil ?? subscription.currentPeriodEnd)
        : subscription.currentPeriodEnd;
    if (
      relationId(subscription.user) !== user.id ||
      currentEnd !== data.periodEnd ||
      (data.kind === 'reminder'
        ? subscription.status !== 'active' || subscription.cancelAtPeriodEnd
        : !['pastDue', ...(data.kind === 'dunning3' ? ['expired'] : [])].includes(
            subscription.status,
          ))
    )
      return null;
    const { renderPaymentMessage } = await import('@/modules/payments/notifications');
    content = {
      ...content,
      ...(await renderPaymentMessage(user, subscription, data.kind)),
      locale: user.locale,
    };
  }
  const orderData = orderDataSchema.safeParse(notification.payload);
  if (notification.type === 'order' && orderData.success) {
    const data = orderData.data;
    const order = await payload.findByID({
      collection: 'orders',
      id: data.orderId,
      req,
      overrideAccess: true,
      depth: 0,
    });
    if (
      (data.artist ? !isEditor(user) : relationId(order.user) !== user.id) ||
      order.status !== data.status
    )
      return null;
    const { shopMessage } = await import('@/modules/shop/notifications');
    content = {
      ...content,
      ...shopMessage(
        user.locale,
        data.artist ? 'artist' : 'order',
        String(order.number),
        order.status,
        order.trackingNumber,
      ),
      href: new URL(
        data.artist ? '/admin/shop' : `/${user.locale}/shop/orders/${order.id}`,
        env.NEXT_PUBLIC_SITE_URL,
      ).toString(),
    };
  }
  return content;
}

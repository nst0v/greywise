import 'server-only';

import { createHash } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { render } from '@react-email/components';
import { createTranslator } from 'next-intl';
import { createLocalReq } from 'payload';
import { createElement } from 'react';
import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { env } from '@/lib/env';
import { getLevel } from '@/modules/entitlements';
import { notificationCopy } from '@/modules/notifications/copy';
import { interestUnsubscribeUrl } from '@/modules/notifications/interest-unsubscribe';
import { NotificationEmail } from '@/modules/notifications/notification-email';
import { relationId } from '@/modules/payments/transaction';

import ru from '../../../messages/ru/emails.json';
import uk from '../../../messages/uk/emails.json';

import { dropOpensAt } from './policy';
import { shopTransaction } from './transaction';

import type { Locale } from '@/i18n/config';
import type { Order, ShopInterest, User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

export function shopMessage(
  locale: Locale,
  kind: 'order' | 'artist' | 'interest',
  title: string,
  status?: Order['status'],
  trackingNumber?: string | null,
) {
  const t = createTranslator({
    locale,
    messages: { emails: locale === 'uk' ? uk : ru },
    namespace: 'emails',
  });
  const statuses = {
    pending: t('shop.status.pending'),
    paid: t('shop.status.paid'),
    packing: t('shop.status.packing'),
    packed: t('shop.status.packed'),
    shipped: t('shop.status.shipped'),
    completed: t('shop.status.completed'),
    delivered: t('shop.status.delivered'),
    canceled: t('shop.status.canceled'),
    refunded: t('shop.status.refunded'),
  };
  const subject =
    kind === 'interest'
      ? t('shop.interestSubject', { title })
      : kind === 'artist'
        ? t('shop.artistSubject', { number: title })
        : t('shop.orderSubject', { number: title });
  const body =
    kind === 'interest'
      ? t('shop.interestBody')
      : kind === 'artist'
        ? t('shop.artistBody')
        : statuses[status ?? 'pending'];
  const tracking =
    trackingNumber && (status === 'shipped' || status === 'delivered' || status === 'completed')
      ? t('shop.tracking', { number: trackingNumber })
      : '';
  return { subject, body: tracking ? `${body}\n${tracking}` : body, action: t('shop.action') };
}

async function sendShopMessage(
  payload: Payload,
  locale: Locale,
  recipient: Pick<ShopInterest, 'id' | 'key' | 'email' | 'user' | 'locale'>,
  text: ReturnType<typeof shopMessage>,
  path: string,
) {
  if (recipient.user || !recipient.email) return;
  const href = new URL(path, env.NEXT_PUBLIC_SITE_URL).toString();
  const unsubscribe = interestUnsubscribeUrl(recipient);
  await payload.sendEmail({
    to: recipient.email,
    subject: text.subject,
    headers: {
      'List-Unsubscribe': `<${unsubscribe}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
    html: await render(
      createElement(NotificationEmail, {
        locale,
        ...text,
        href,
        unsubscribe: { href: unsubscribe, label: notificationCopy[locale].unsubscribe },
      }),
    ),
  });
}

async function queueOrderNotice(
  req: PayloadRequest,
  order: Order,
  userId: number,
  artist: boolean,
) {
  const dedupeKey = `shop:${order.id}:${order.status}:${userId}:${artist}`;
  const previous = await req.payload.find({
    collection: 'notifications',
    req,
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { dedupeKey: { equals: dedupeKey } },
  });
  if (previous.totalDocs) return;
  await req.payload.create({
    collection: 'notifications',
    req,
    overrideAccess: true,
    depth: 0,
    data: {
      user: userId,
      type: 'order',
      dedupeKey,
      groupKey: `shop:${order.id}`,
      payload: { orderId: order.id, status: order.status, artist },
    },
  });
}

export async function queueShopOrderMessages(req: PayloadRequest, orderId: number) {
  const order = await req.payload.findByID({
    collection: 'orders',
    id: orderId,
    req,
    overrideAccess: true,
    depth: 0,
  });
  await queueOrderNotice(req, order, relationId(order.user), false);
  if (order.status !== 'paid') return;
  for (let page = 1; ; page++) {
    const artists = await req.payload.find({
      collection: 'users',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 100,
      page,
      where: { roles: { in: ['artist'] } },
    });
    for (const artist of artists.docs) await queueOrderNotice(req, order, artist.id, true);
    if (!artists.hasNextPage) break;
  }
}

export async function deliverShopOrderMessage(payload: Payload, notificationId: number) {
  const { deliverNotification } = await import('@/modules/notifications/delivery');
  await deliverNotification(payload, notificationId);
}

export async function deliverShopInterest(payload: Payload, interestId: number) {
  await shopTransaction(
    payload,
    null,
    createHash('sha256').update(`interest:${interestId}`).digest('hex'),
    async (req, db) => {
      await db.execute(sql`SELECT id FROM shop_interests WHERE id=${interestId} FOR UPDATE`);
      const interest = (
        await payload.find({
          collection: 'shopInterests',
          where: { id: { equals: interestId } },
          limit: 1,
          req,
          overrideAccess: true,
          depth: 0,
        })
      ).docs[0];
      if (!interest) return;
      if (interest.notifiedAt || !isEnabled('shop') || !isEnabled('shopCheckout')) return;
      let user: User | undefined;
      if (interest.user)
        user = await payload.findByID({
          collection: 'users',
          id: relationId(interest.user),
          req,
          overrideAccess: true,
          depth: 0,
        });
      if (user && (user.bannedAt || user.deletedAt || user.anonymizedAt)) return;
      const viewerReq = await createLocalReq(
        { user, req: { transactionID: req.transactionID } },
        payload,
      );
      const product = (
        await payload.find({
          collection: 'products',
          req: viewerReq,
          overrideAccess: false,
          locale: interest.locale,
          depth: 0,
          limit: 1,
          where: {
            id: { equals: relationId(interest.product) },
            isActive: { equals: true },
            _status: { equals: 'published' },
          },
        })
      ).docs[0];
      if (!product || dropOpensAt(product, (await getLevel(viewerReq)) > 0) > Date.now()) return;
      const stock = await db.execute(
        sql`SELECT 1 FROM products_variants WHERE _parent_id=${product.id} AND stock>reserved ${interest.sku ? sql`AND sku=${interest.sku}` : sql``} LIMIT 1`,
      );
      if (!stock.rows.length) return;
      if (interest.telegramId && (!user || user.telegramId !== interest.telegramId)) return;
      if (user) {
        const { queueUniqueNotification } = await import('@/modules/notifications/producers');
        await queueUniqueNotification(
          payload,
          user.id,
          'merchReminder',
          `interest:${interest.id}:${interest.updatedAt}`,
          {
            source: { collection: 'products', id: product.id },
            interestId: interest.id,
            kind: 'merchAvailable',
            channels: ['inApp', interest.telegramId ? 'telegram' : 'email'],
            href: `/${user.locale}/shop/p/${product.slug}`,
          },
          req,
        );
      } else {
        await sendShopMessage(
          payload,
          interest.locale,
          interest,
          shopMessage(interest.locale, 'interest', product.title),
          `/${interest.locale}/shop/p/${product.slug}`,
        );
      }
      await payload.update({
        collection: 'shopInterests',
        id: interest.id,
        req,
        overrideAccess: true,
        depth: 0,
        data: { notifiedAt: new Date().toISOString() },
      });
    },
  );
}

export async function queueDueShopInterests(payload: Payload) {
  if (!isEnabled('shopCheckout') || !isEnabled('shop')) return;
  const result = await payload.db.drizzle
    .execute(sql`SELECT i.id FROM shop_interests i JOIN products p ON p.id=i.product_id AND p.deleted_at IS NULL
    LEFT JOIN users u ON u.id=i.user_id
    LEFT JOIN LATERAL (SELECT max(pl.level) AS level FROM subscriptions s JOIN plans pl ON pl.id=s.plan_id
      WHERE s.user_id=i.user_id AND pl.is_active=true AND s.current_period_start<=now()
      AND ((s.status IN ('active','canceled') AND s.current_period_end>now()) OR (s.status='pastDue' AND s.grace_ends_at>now()))) vip ON true
    WHERE i.notified_at IS NULL AND p.is_active=true AND p._status='published'
    AND (u.id IS NULL OR (u.banned_at IS NULL AND u.deleted_at IS NULL AND u.anonymized_at IS NULL))
    AND coalesce(p.min_level,0)<=coalesce(vip.level,0)
    AND (p.published_at IS NULL OR p.published_at<=now())
    AND (p.is_drop IS NOT TRUE OR p.drop_at IS NULL OR p.drop_at-(CASE WHEN coalesce(vip.level,0)>0 THEN coalesce(p.vip_early_access_minutes,0) ELSE 0 END)*interval '1 minute'<=now())
    AND EXISTS(SELECT 1 FROM products_variants v WHERE v._parent_id=p.id AND v.stock>v.reserved AND (i.sku IS NULL OR i.sku=v.sku))
    AND NOT EXISTS(SELECT 1 FROM payload_jobs j WHERE j.task_slug='shop-interest-message' AND j.completed_at IS NULL AND j.input->>'interestId'=i.id::text)
    ORDER BY i.id LIMIT 100`);
  for (const row of z.array(z.object({ id: z.coerce.number() })).parse(result.rows))
    await payload.jobs.queue({
      task: 'shop-interest-message',
      input: { interestId: row.id },
      overrideAccess: true,
    });
}

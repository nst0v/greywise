import 'server-only';

import { createLocalReq } from 'payload';

import { isEnabled } from '@/config/features';

import { forNotificationUsers, queueUniqueNotification } from './producers';

import type { Locale } from '@/i18n/config';
import type { Payload } from 'payload';

const day = 86_400_000;
export function digestWindow(now: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value;
  return value('weekday') === 'Mon' && value('hour') === '09'
    ? `${value('year')}-${value('month')}-${value('day')}`
    : null;
}

export function digestCopy(locale: Locale, total: number) {
  return locale === 'uk'
    ? {
        title: 'Поки тебе не було',
        body: `На порталі залишилося непрочитаних сповіщень: ${total}. Зазирни, коли матимеш настрій.`,
      }
    : {
        title: 'Пока тебя не было',
        body: `На портале осталось непрочитанных уведомлений: ${total}. Загляни, когда будет настроение.`,
      };
}

export async function queueWeeklyDigests(payload: Payload, now = new Date()) {
  await forNotificationUsers(payload, async (user) => {
    const week = digestWindow(now, user.timezone);
    if (!week) return;
    const missed = await payload.count({
      collection: 'notifications',
      overrideAccess: true,
      where: {
        user: { equals: user.id },
        readAt: { exists: false },
        inAppVisible: { not_equals: false },
        createdAt: {
          greater_than_equal: new Date(now.getTime() - 7 * day).toISOString(),
          less_than: now.toISOString(),
        },
        type: { not_in: ['digest', 'order', 'subscription', 'renewal', 'dunning', 'moderation'] },
      },
    });
    if (!missed.totalDocs) return;
    await queueUniqueNotification(payload, user.id, 'digest', `digest:${user.id}:${week}`, {
      localized: { ru: digestCopy('ru', missed.totalDocs), uk: digestCopy('uk', missed.totalDocs) },
      href: '/account/notifications',
      total: missed.totalDocs,
    });
  });
}

export async function queueEventReminders(payload: Payload, now = new Date()) {
  if (!isEnabled('events')) return;
  for (let after = 0; ;) {
    const attendees = await payload.find({
      collection: 'eventAttendance',
      overrideAccess: true,
      depth: 0,
      limit: 100,
      sort: 'id',
      where: {
        id: { greater_than: after },
        type: { equals: 'going' },
        'event.startsAt': {
          greater_than: now.toISOString(),
          less_than_equal: new Date(now.getTime() + day).toISOString(),
        },
        'event.status': { equals: 'scheduled' },
      },
    });
    for (const attendance of attendees.docs) {
      after = attendance.id;
      const userId = typeof attendance.user === 'number' ? attendance.user : attendance.user.id;
      const eventId = typeof attendance.event === 'number' ? attendance.event : attendance.event.id;
      const user = await payload.findByID({
        collection: 'users',
        id: userId,
        depth: 0,
        overrideAccess: true,
      });
      const req = await createLocalReq({ user: { ...user, collection: 'users' } }, payload);
      const events = await payload.find({
        collection: 'events',
        req,
        overrideAccess: false,
        locale: user.locale,
        fallbackLocale: false,
        depth: 0,
        limit: 1,
        where: { id: { equals: eventId } },
      });
      const event = events.docs[0];
      if (!event?.slug || !event.title) continue;
      await queueUniqueNotification(
        payload,
        user.id,
        'eventReminder',
        `event-reminder:${event.id}:${event.startsAt}:${user.id}`,
        {
          source: { collection: 'events', id: event.id },
          eventId: event.id,
          startsAt: event.startsAt,
          href: `/${user.locale}/events/${encodeURIComponent(event.slug)}`,
        },
      );
    }
    if (attendees.docs.length < 100) return;
  }
}

export async function queueMerchReminders(payload: Payload, now = new Date()) {
  if (!isEnabled('shop')) return;
  for (let after = 0; ;) {
    const interests = await payload.find({
      collection: 'shopInterests',
      overrideAccess: true,
      depth: 0,
      limit: 100,
      sort: 'id',
      where: {
        id: { greater_than: after },
        user: { exists: true },
        'product.isDrop': { equals: true },
        'product.isActive': { equals: true },
        'product.dropAt': {
          greater_than: now.toISOString(),
          less_than_equal: new Date(now.getTime() + day).toISOString(),
        },
      },
    });
    for (const interest of interests.docs) {
      after = interest.id;
      if (!interest.user) continue;
      const user = await payload.findByID({
        collection: 'users',
        id: typeof interest.user === 'number' ? interest.user : interest.user.id,
        overrideAccess: true,
        depth: 0,
      });
      const req = await createLocalReq({ user: { ...user, collection: 'users' } }, payload);
      const products = await payload.find({
        collection: 'products',
        req,
        overrideAccess: false,
        locale: user.locale,
        fallbackLocale: false,
        depth: 0,
        limit: 1,
        where: {
          id: {
            equals: typeof interest.product === 'number' ? interest.product : interest.product.id,
          },
        },
      });
      const product = products.docs[0];
      if (!product?.slug || !product.title || !product.dropAt) continue;
      await queueUniqueNotification(
        payload,
        user.id,
        'merchReminder',
        `merch-reminder:${product.id}:${product.dropAt}:${user.id}`,
        {
          source: { collection: 'products', id: product.id },
          dropAt: product.dropAt,
          href: `/${user.locale}/shop/p/${encodeURIComponent(product.slug)}`,
        },
      );
    }
    if (interests.docs.length < 100) return;
  }
}

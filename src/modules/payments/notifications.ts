import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { render } from '@react-email/components';
import { createTranslator } from 'next-intl';
import { createElement } from 'react';
import { z } from 'zod';

import { env } from '@/lib/env';
import { NotificationEmail } from '@/modules/notifications/notification-email';

import ru from '../../../messages/ru/emails.json';
import uk from '../../../messages/uk/emails.json';

import { paymentTransaction, relationId } from './transaction';

import type { Locale } from '@/i18n/config';
import type { Subscription, User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

const kinds = ['dunning0', 'dunning1', 'dunning3', 'reminder'] as const;
export type PaymentMessageKind = (typeof kinds)[number];
const delivery = z.object({
  kind: z.enum(kinds),
  subscriptionId: z.number().int().positive(),
  periodEnd: z.iso.datetime(),
  email: z.enum(['sent', 'skipped']).optional(),
  telegram: z.enum(['sent', 'skipped']).optional(),
});

export async function renderPaymentMessage(
  user: Pick<User, 'locale' | 'timezone'>,
  subscription: Pick<
    Subscription,
    'amount' | 'currency' | 'currentPeriodEnd' | 'graceEndsAt' | 'pauseUntil'
  >,
  kind: PaymentMessageKind,
) {
  const locale: Locale = user.locale;
  const t = createTranslator({
    locale,
    messages: { emails: locale === 'uk' ? uk : ru },
    namespace: 'emails',
  });
  const deadline =
    kind === 'reminder'
      ? (subscription.pauseUntil ?? subscription.currentPeriodEnd)
      : subscription.graceEndsAt;
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: user.timezone,
  }).format(new Date(deadline ?? subscription.currentPeriodEnd ?? ''));
  const amount = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: subscription.currency,
  }).format(subscription.amount / 100);
  const texts = {
    dunning0: {
      subject: t('payments.dunning0.subject'),
      body: t('payments.dunning0.body', { date }),
    },
    dunning1: {
      subject: t('payments.dunning1.subject'),
      body: t('payments.dunning1.body', { date }),
    },
    dunning3: { subject: t('payments.dunning3.subject'), body: t('payments.dunning3.body') },
    reminder: {
      subject: t('payments.reminder.subject'),
      body: t('payments.reminder.body', { date, amount }),
    },
  };
  const text = texts[kind];
  const action = t('payments.action');
  const href = new URL(`/${locale}/account/billing`, env.NEXT_PUBLIC_SITE_URL).toString();
  return {
    ...text,
    action,
    href,
    html: await render(createElement(NotificationEmail, { locale, ...text, action, href })),
  };
}

export async function queuePaymentMessage(
  req: PayloadRequest,
  subscription: Subscription,
  kind: PaymentMessageKind,
): Promise<void> {
  const periodEnd =
    kind === 'reminder'
      ? (subscription.pauseUntil ?? subscription.currentPeriodEnd)
      : subscription.currentPeriodEnd;
  if (!periodEnd) return;
  const groupKey = `payment:${subscription.id}:${periodEnd}:${kind}`;
  const previous = await req.payload.find({
    collection: 'notifications',
    req,
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { groupKey: { equals: groupKey } },
  });
  if (previous.totalDocs > 0) return;
  const notification = await req.payload.create({
    collection: 'notifications',
    req,
    overrideAccess: true,
    depth: 0,
    data: {
      user: relationId(subscription.user),
      type: 'subscription',
      groupKey,
      payload: { kind, subscriptionId: subscription.id, periodEnd },
    },
  });
  await req.payload.jobs.queue({
    task: 'payment-message',
    input: { notificationId: notification.id },
    req,
    overrideAccess: true,
  });
}

export async function deliverPaymentMessage(
  payload: Payload,
  notificationId: number,
): Promise<void> {
  const initial = await payload.findByID({
    collection: 'notifications',
    id: notificationId,
    overrideAccess: true,
    depth: 0,
  });
  const userId = relationId(initial.user);
  for (const channel of ['email', 'telegram'] as const) {
    await paymentTransaction(payload, userId, async (req, db) => {
      await db.execute(sql`SELECT id FROM notifications WHERE id=${notificationId} FOR UPDATE`);
      const notification = await payload.findByID({
        collection: 'notifications',
        id: notificationId,
        req,
        overrideAccess: true,
        depth: 0,
      });
      const message = delivery.parse(notification.payload);
      if (message[channel]) return;
      const user = await payload.findByID({
        collection: 'users',
        id: userId,
        req,
        overrideAccess: true,
        depth: 0,
      });
      const subscription = await payload.findByID({
        collection: 'subscriptions',
        id: message.subscriptionId,
        req,
        overrideAccess: true,
        depth: 0,
      });
      const preferences = await payload.find({
        collection: 'notificationPrefs',
        req,
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: {
          user: { equals: userId },
          type: { equals: 'subscription' },
          channel: { equals: channel },
        },
      });
      const obsolete =
        (message.kind === 'reminder'
          ? (subscription.pauseUntil ?? subscription.currentPeriodEnd)
          : subscription.currentPeriodEnd) !== message.periodEnd ||
        (message.kind === 'reminder'
          ? subscription.status !== 'active' || subscription.cancelAtPeriodEnd
          : !['pastDue', ...(message.kind === 'dunning3' ? ['expired'] : [])].includes(
              subscription.status,
            ));
      let status: 'sent' | 'skipped' = 'skipped';
      if (
        !obsolete &&
        !user.bannedAt &&
        !user.deletedAt &&
        !user.anonymizedAt &&
        preferences.docs[0]?.enabled !== false
      ) {
        const text = await renderPaymentMessage(user, subscription, message.kind);
        if (channel === 'email' && user.email && user._verified) {
          await payload.sendEmail({ to: user.email, subject: text.subject, html: text.html });
          status = 'sent';
        } else if (channel === 'telegram' && user.telegramId && env.TELEGRAM_BOT_TOKEN) {
          const response = await fetch(
            `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
            {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                chat_id: user.telegramId,
                text: `${text.subject}\n\n${text.body}`,
                reply_markup: { inline_keyboard: [[{ text: text.action, url: text.href }]] },
              }),
              signal: AbortSignal.timeout(5_000),
            },
          );
          if (!response.ok) throw new Error('Payment Telegram delivery failed');
          const result: unknown = await response.json();
          if (!z.object({ ok: z.literal(true) }).safeParse(result).success)
            throw new Error('Payment Telegram delivery failed');
          status = 'sent';
        }
      }
      // shortcut: a transport acknowledgement lost after delivery can repeat a message; use provider delivery IDs when available.
      await payload.update({
        collection: 'notifications',
        id: notificationId,
        req,
        overrideAccess: true,
        depth: 0,
        data: { payload: { ...message, [channel]: status } },
      });
    });
  }
}

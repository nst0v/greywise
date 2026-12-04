import 'server-only';

import { render } from '@react-email/components';
import { createTranslator } from 'next-intl';
import { createElement } from 'react';

import { env } from '@/lib/env';
import { NotificationEmail } from '@/modules/notifications/notification-email';

import ru from '../../../messages/ru/emails.json';
import uk from '../../../messages/uk/emails.json';

import { relationId } from './transaction';

import type { Locale } from '@/i18n/config';
import type { Subscription, User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

export type PaymentMessageKind = 'dunning0' | 'dunning1' | 'dunning3' | 'reminder';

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
  await req.payload.create({
    collection: 'notifications',
    req,
    overrideAccess: true,
    depth: 0,
    data: {
      user: relationId(subscription.user),
      type: kind === 'reminder' ? 'renewal' : 'dunning',
      dedupeKey: groupKey,
      groupKey,
      payload: { kind, subscriptionId: subscription.id, periodEnd },
    },
  });
}

export async function deliverPaymentMessage(
  payload: Payload,
  notificationId: number,
): Promise<void> {
  const { deliverNotification } = await import('@/modules/notifications/delivery');
  await deliverNotification(payload, notificationId);
}

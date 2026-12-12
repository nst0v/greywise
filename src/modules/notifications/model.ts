import { z } from 'zod';

import { orderStatuses } from '@/modules/schema/commerce-constants';
import { notificationChannels, notificationTypes } from '@/modules/schema/community-constants';

export type NotificationType = (typeof notificationTypes)[number];
export type NotificationChannel = (typeof notificationChannels)[number];
export const transactionalTypes: readonly NotificationType[] = [
  'order',
  'subscription',
  'renewal',
  'dunning',
  'moderation',
];
export const notificationDataSchema = z
  .object({
    href: z.string().max(2000).optional(),
    channels: z.array(z.enum(notificationChannels)).optional(),
    localized: z
      .object({
        ru: z.object({ title: z.string().max(200), body: z.string().max(4000) }),
        uk: z.object({ title: z.string().max(200), body: z.string().max(4000) }),
      })
      .optional(),
  })
  .passthrough();
export function defaultPreference(type: NotificationType, channel: NotificationChannel): boolean {
  if (channel === 'inApp') return true;
  if (channel === 'email') return transactionalTypes.includes(type) || type === 'eventReminder';
  return !['reaction', 'threadActivity', 'digest', 'post', 'video'].includes(type);
}

export const publicationCollections = [
  'tracks',
  'albums',
  'videos',
  'posts',
  'events',
  'questionAnswers',
] as const;
export const publicationInput = z.object({
  collection: z.enum(publicationCollections),
  id: z.number().int().positive(),
});

const legacyPaymentSchema = z.object({
  kind: z.enum(['dunning0', 'dunning1', 'dunning3', 'reminder']),
  subscriptionId: z.number().int().positive(),
  periodEnd: z.iso.datetime(),
});
const legacyOrderSchema = z.object({
  orderId: z.number().int().positive(),
  status: z.enum(orderStatuses),
  artist: z.boolean(),
});
export function legacyDeliveryStatus(
  type: NotificationType,
  channel: NotificationChannel,
  data: unknown,
): 'sent' | 'skipped' | null {
  if (channel === 'inApp') return null;
  if (
    ['subscription', 'renewal', 'dunning'].includes(type) &&
    legacyPaymentSchema.safeParse(data).success
  ) {
    const flag = z.enum(['sent', 'skipped']).safeParse(Reflect.get(Object(data), channel));
    return flag.success ? flag.data : null;
  }
  // Old shop booleans marked both delivered and deliberately skipped channels as completed.
  if (
    type === 'order' &&
    legacyOrderSchema.safeParse(data).success &&
    Reflect.get(Object(data), channel) === true
  )
    return 'skipped';
  return null;
}

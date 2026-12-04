import { z } from 'zod';

import { onDomainEvent } from '@/lib/events';

import { publicationCollections, publicationInput } from './model';

import type { TaskConfig } from 'payload';

export const notificationProducerTasks: TaskConfig[] = [
  {
    slug: 'notification-publication',
    retries: { attempts: 5, backoff: { type: 'exponential', delay: 60000 } },
    inputSchema: [
      { name: 'collection', type: 'text', required: true, label: { ru: 'Раздел', uk: 'Розділ' } },
      { name: 'id', type: 'number', required: true, label: { ru: 'Материал', uk: 'Матеріал' } },
    ],
    handler: async ({ input, req }) => {
      const { notifyPublication } = await import('./producers');
      await notifyPublication(req.payload, publicationInput.parse(input));
      return { output: {} };
    },
  },
  {
    slug: 'notification-schedule',
    schedule: [{ cron: '* * * * *', queue: 'default' }],
    retries: { attempts: 5, backoff: { type: 'exponential', delay: 60000 } },
    handler: async ({ req }) => {
      const { queueEventReminders, queueMerchReminders, queueWeeklyDigests } =
        await import('./scheduled');
      const { queueDueAnnouncements } = await import('./announcements');
      await queueEventReminders(req.payload);
      await queueMerchReminders(req.payload);
      await queueWeeklyDigests(req.payload);
      await queueDueAnnouncements(req.payload);
      return { output: {} };
    },
  },
];

let registered = false;
export function registerNotificationProducers() {
  if (registered) return;
  registered = true;
  onDomainEvent(async (event) => {
    if (event.type !== 'record.changed') return;
    const collection = z.enum(publicationCollections).safeParse(event.collection);
    if (
      collection.success &&
      event.doc._status === 'published' &&
      event.previousDoc?._status !== 'published'
    ) {
      await event.req.payload.jobs.queue({
        task: 'notification-publication',
        input: { collection: collection.data, id: Number(event.id) },
        req: event.req,
        overrideAccess: true,
        ...(typeof event.doc.publishedAt === 'string' &&
        Date.parse(event.doc.publishedAt) > Date.now()
          ? { waitUntil: new Date(event.doc.publishedAt) }
          : {}),
      });
    }
    if (
      event.collection === 'userBadges' &&
      !event.doc.revokedAt &&
      (event.operation === 'create' || event.previousDoc?.revokedAt)
    ) {
      const relation = z
        .union([z.number(), z.object({ id: z.number() })])
        .transform((value) => (typeof value === 'number' ? value : value.id));
      const { queueUniqueNotification } = await import('./producers');
      await queueUniqueNotification(
        event.req.payload,
        relation.parse(event.doc.user),
        'badge',
        `badge:${event.id}`,
        {
          awardId: Number(event.id),
          href: '/fans/badges',
        },
        event.req,
      );
    }
  });
}

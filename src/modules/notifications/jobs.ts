import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { onDomainEvent } from '@/lib/events';

import { defaultPreference } from './model';

import type { NotificationType } from './model';
import type { Payload, TaskConfig } from 'payload';

export const notificationTasks: TaskConfig[] = [
  {
    slug: 'notification-deliver',
    retries: { attempts: 5, backoff: { type: 'exponential', delay: 60_000 } },
    inputSchema: [
      {
        name: 'notificationId',
        type: 'number',
        required: true,
        label: { ru: 'Уведомление', uk: 'Сповіщення' },
      },
    ],
    handler: async ({ input, req }) => {
      const data = z.object({ notificationId: z.number().int().positive() }).parse(input);
      const { deliverNotification } = await import('./delivery');
      await deliverNotification(req.payload, data.notificationId);
      return { output: {} };
    },
  },
  {
    slug: 'notification-recover',
    retries: 3,
    schedule: [{ cron: '*/5 * * * *', queue: 'default' }],
    handler: async ({ req }) => {
      await recoverNotificationDeliveries(req.payload);
      return { output: {} };
    },
  },
];

export async function recoverNotificationDeliveries(payload: Payload) {
  const rows = await payload.db.drizzle.execute(sql`SELECT DISTINCT d.notification_id AS id
    FROM notification_deliveries d
    WHERE d.status IN ('failed','pending') AND d.next_attempt_at<=now() AND coalesce(d.attempts,0)<5
    AND NOT EXISTS(SELECT 1 FROM payload_jobs j WHERE j.task_slug='notification-deliver' AND j.completed_at IS NULL AND j.has_error=false AND j.input->>'notificationId'=d.notification_id::text)
    ORDER BY d.notification_id LIMIT 100`);
  for (const row of z.array(z.object({ id: z.coerce.number().int().positive() })).parse(rows.rows))
    await payload.jobs.queue({
      task: 'notification-deliver',
      input: { notificationId: row.id },
      overrideAccess: true,
    });
}
let registered = false;
export function registerNotificationDeliveryListeners() {
  if (registered) return;
  registered = true;
  onDomainEvent(async (event) => {
    if (event.collection !== 'notifications' || event.operation !== 'create') return;
    const userId = z
      .union([z.number(), z.object({ id: z.number() })])
      .transform((value) => (typeof value === 'number' ? value : value.id))
      .parse(event.doc.user);
    const type = event.doc.type as NotificationType;
    const preferences = await event.req.payload.find({
      collection: 'notificationPrefs',
      req: event.req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { user: { equals: userId }, type: { equals: type }, channel: { equals: 'inApp' } },
    });
    const channels = z
      .object({ channels: z.array(z.enum(['inApp', 'email', 'telegram'])).optional() })
      .safeParse(event.doc.payload ?? {});
    const visible =
      (preferences.docs[0]?.enabled ?? defaultPreference(type, 'inApp')) &&
      (!channels.success || !channels.data.channels || channels.data.channels.includes('inApp'));
    if (!visible)
      await event.req.payload.update({
        collection: 'notifications',
        id: Number(event.id),
        req: event.req,
        overrideAccess: true,
        data: { inAppVisible: false },
        depth: 0,
      });
    if (event.req.context.notificationsDemo === true) return;
    await event.req.payload.jobs.queue({
      task: 'notification-deliver',
      req: event.req,
      overrideAccess: true,
      input: { notificationId: Number(event.id) },
    });
  });
}

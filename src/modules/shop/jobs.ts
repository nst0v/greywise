import { z } from 'zod';

import { onDomainEvent } from '@/lib/events';

import type { TaskConfig } from 'payload';

let registered = false;
export function registerShopListeners() {
  if (registered) return;
  registered = true;
  onDomainEvent(async (event) => {
    if (
      event.type === 'record.changed' &&
      event.collection === 'orders' &&
      event.doc.status !== event.previousDoc?.status
    ) {
      const { queueShopOrderMessages } = await import('./notifications');
      await queueShopOrderMessages(event.req, Number(event.id));
    }
  });
}
export const shopTasks: TaskConfig[] = [
  {
    slug: 'shop-maintenance',
    schedule: [{ cron: '* * * * *', queue: 'default' }],
    retries: { attempts: 5, backoff: { type: 'exponential', delay: 60000 } },
    handler: async ({ req }) => {
      const { releaseExpiredReservations } = await import('./inventory');
      const { queueDueShopInterests } = await import('./notifications');
      await releaseExpiredReservations(req.payload);
      await queueDueShopInterests(req.payload);
      return { output: {} };
    },
  },
  {
    slug: 'shop-order-message',
    inputSchema: [
      {
        name: 'notificationId',
        type: 'number',
        required: true,
        label: { ru: 'Уведомление', uk: 'Сповіщення' },
      },
    ],
    retries: { attempts: 5, backoff: { type: 'exponential', delay: 60000 } },
    handler: async ({ req, input }) => {
      const { deliverShopOrderMessage } = await import('./notifications');
      await deliverShopOrderMessage(
        req.payload,
        z.object({ notificationId: z.number().int().positive() }).parse(input).notificationId,
      );
      return { output: {} };
    },
  },
  {
    slug: 'shop-interest-message',
    inputSchema: [
      {
        name: 'interestId',
        type: 'number',
        required: true,
        label: { ru: 'Ожидание товара', uk: 'Очікування товару' },
      },
    ],
    retries: { attempts: 5, backoff: { type: 'exponential', delay: 60000 } },
    handler: async ({ req, input }) => {
      const { deliverShopInterest } = await import('./notifications');
      await deliverShopInterest(
        req.payload,
        z.object({ interestId: z.number().int().positive() }).parse(input).interestId,
      );
      return { output: {} };
    },
  },
];

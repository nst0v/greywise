import { z } from 'zod';

import type { TaskConfig } from 'payload';

export const paymentTasks: TaskConfig[] = [
  {
    slug: 'expireSubscriptions',
    handler: async ({ req }) => {
      const { maintainPayments } = await import('./maintenance');
      await maintainPayments(req.payload);
      return { output: {} };
    },
  },
  {
    slug: 'payment-webhook',
    retries: { attempts: 8, backoff: { type: 'exponential', delay: 5000 } },
    inputSchema: [
      { name: 'eventId', type: 'number', required: true, label: { ru: 'Событие', uk: 'Подія' } },
    ],
    handler: async ({ input, req }) => {
      const { processPaymentEvent } = await import('./processing');
      await processPaymentEvent(
        req.payload,
        z.object({ eventId: z.number().int().positive() }).parse(input).eventId,
      );
      return { output: {} };
    },
  },
  {
    slug: 'payments-maintenance',
    schedule: [{ cron: '* * * * *', queue: 'default' }],
    retries: { attempts: 5, backoff: { type: 'exponential', delay: 60_000 } },
    handler: async ({ req }) => {
      const { maintainPayments } = await import('./maintenance');
      await maintainPayments(req.payload);
      return { output: {} };
    },
  },
  {
    slug: 'payment-renewal',
    retries: { attempts: 5, backoff: { type: 'exponential', delay: 60_000 } },
    inputSchema: [
      {
        name: 'subscriptionId',
        type: 'number',
        required: true,
        label: { ru: 'Подписка', uk: 'Підписка' },
      },
      {
        name: 'periodEnd',
        type: 'date',
        required: true,
        label: { ru: 'Дата продления', uk: 'Дата продовження' },
      },
    ],
    handler: async ({ input, req }) => {
      const { renewSubscription } = await import('./renewals');
      const data = z
        .object({ subscriptionId: z.number().int().positive(), periodEnd: z.iso.datetime() })
        .parse(input);
      await renewSubscription(req.payload, data.subscriptionId, data.periodEnd);
      return { output: {} };
    },
  },
  {
    slug: 'payment-refund',
    retries: { attempts: 8, backoff: { type: 'exponential', delay: 60_000 } },
    inputSchema: [
      { name: 'paymentId', type: 'number', required: true, label: { ru: 'Платёж', uk: 'Платіж' } },
    ],
    handler: async ({ input, req }) => {
      const { refundPayment } = await import('./refunds');
      await refundPayment(
        req.payload,
        z.object({ paymentId: z.number().int().positive() }).parse(input).paymentId,
      );
      return { output: {} };
    },
  },
  {
    slug: 'payment-message',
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
      const { deliverPaymentMessage } = await import('./notifications');
      await deliverPaymentMessage(
        req.payload,
        z.object({ notificationId: z.number().int().positive() }).parse(input).notificationId,
      );
      return { output: {} };
    },
  },
];

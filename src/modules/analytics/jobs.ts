import { z } from 'zod';

import { isStaff } from '@/access';
import { onDomainEvent } from '@/lib/events';
import { analyticsAllowed } from '@/modules/legal/analytics-consent';

import { analyticsConsentCookie, analyticsCookie, readCookie, visitorTokenSchema } from './schema';

import type { TaskConfig } from 'payload';

let registered = false;
export function registerAnalyticsListeners() {
  if (registered) return;
  registered = true;
  onDomainEvent(async (event) => {
    if (
      event.type === 'record.changed' &&
      event.collection === 'users' &&
      event.operation === 'create' &&
      !isStaff(event.req.user) &&
      Array.isArray(event.doc.roles) &&
      event.doc.roles.some((role) => role === 'fan' || role === 'vip') &&
      typeof event.id === 'number' &&
      analyticsAllowed(readCookie(event.req.headers, analyticsConsentCookie))
    ) {
      const token = visitorTokenSchema.safeParse(readCookie(event.req.headers, analyticsCookie));
      const createdAt = z.iso.datetime({ offset: true }).safeParse(event.doc.createdAt);
      if (token.success && createdAt.success) {
        const { analyticsHash } = await import('./storage');
        await event.req.payload.jobs.queue({
          task: 'analytics-conversion',
          req: event.req,
          overrideAccess: true,
          input: {
            userId: event.id,
            visitorHash: analyticsHash('visitor', token.data),
            createdAt: createdAt.data,
          },
        });
      }
    }
    if (
      event.type === 'record.changed' &&
      event.collection === 'users' &&
      event.doc.anonymizedAt &&
      !event.previousDoc?.anonymizedAt
    ) {
      await event.req.payload.jobs.queue({
        task: 'analytics-retention',
        req: event.req,
        overrideAccess: true,
        input: {},
      });
    }
    if (
      event.type === 'record.changed' &&
      event.collection === 'payments' &&
      event.doc.status === 'succeeded' &&
      event.previousDoc?.status !== 'succeeded' &&
      typeof event.id === 'number'
    ) {
      await event.req.payload.jobs.queue({
        task: 'analytics-conversion',
        req: event.req,
        overrideAccess: true,
        input: { paymentId: event.id },
      });
    }
  });
}
export const analyticsTasks: TaskConfig[] = [
  {
    slug: 'analytics-conversion',
    retries: 5,
    inputSchema: [
      { name: 'paymentId', type: 'number' },
      { name: 'userId', type: 'number' },
      { name: 'visitorHash', type: 'text' },
      { name: 'createdAt', type: 'date' },
    ],
    handler: async ({ input, req }) => {
      const parsed = z
        .union([
          z.object({ paymentId: z.number().int().positive() }),
          z.object({
            userId: z.number().int().positive(),
            visitorHash: z.string().regex(/^[a-f0-9]{64}$/u),
            createdAt: z.iso.datetime({ offset: true }),
          }),
        ])
        .parse(input);
      const { recordPaidConversion, recordRegistration } = await import('./storage');
      if ('paymentId' in parsed) await recordPaidConversion(req.payload, parsed.paymentId);
      else
        await recordRegistration(req.payload, parsed.userId, parsed.visitorHash, parsed.createdAt);
      return { output: {} };
    },
  },
  {
    slug: 'analytics-retention',
    retries: 3,
    schedule: [{ cron: '35 3 * * *', queue: 'default' }],
    handler: async ({ req }) => {
      const { purgeAnalytics } = await import('./storage');
      await purgeAnalytics(req.payload);
      return { output: {} };
    },
  },
];

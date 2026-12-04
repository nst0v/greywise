import { onDomainEvent } from '@/lib/events';
import { deliverNotification } from '@/modules/notifications/delivery';

import { queueAppealNotification } from './appeal-notification';

import type { TaskConfig } from 'payload';

export const safetyTasks: TaskConfig[] = [
  {
    slug: 'safety-appeal-link',
    retries: { attempts: 5, backoff: { type: 'exponential', delay: 60000 } },
    inputSchema: [
      { name: 'actionId', type: 'number', required: true, label: { ru: 'Решение', uk: 'Рішення' } },
    ],
    handler: async ({ input, req }) => {
      const actionId = Number(Reflect.get(Object(input), 'actionId'));
      if (!Number.isSafeInteger(actionId) || actionId < 1)
        throw new Error('Invalid appeal notification job');
      const notificationId = await queueAppealNotification(req.payload, actionId);
      if (notificationId !== null) await deliverNotification(req.payload, notificationId);

      return { output: {} };
    },
  },
];
let registered = false;
export function registerSafetyListeners() {
  if (registered) return;
  registered = true;
  onDomainEvent(async (event) => {
    if (
      event.collection !== 'moderationActions' ||
      event.operation !== 'create' ||
      !['warn', 'mute', 'ban', 'shadowBan', 'hide', 'delete', 'revokeTrust'].includes(
        String(event.doc.action),
      )
    )
      return;
    await event.req.payload.jobs.queue({
      task: 'safety-appeal-link',
      req: event.req,
      overrideAccess: true,
      input: { actionId: Number(event.id) },
    });
  });
}

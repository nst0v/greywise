import { onDomainEvent } from '@/lib/events';
import { communityOptions } from '@/modules/schema/community-constants';

import type { TaskConfig } from 'payload';

export const moderationTasks: TaskConfig[] = [
  {
    slug: 'moderation-heavy',
    retries: { attempts: 3, backoff: { type: 'exponential', delay: 60000 } },
    inputSchema: [
      {
        name: 'collection',
        type: 'select',
        required: true,
        options: communityOptions(['threads', 'posts_forum']),
        label: { ru: 'Раздел', uk: 'Розділ' },
      },
      { name: 'recordId', type: 'number', required: true, label: { ru: 'Запись', uk: 'Запис' } },
      {
        name: 'fingerprint',
        type: 'text',
        required: true,
        label: { ru: 'Отпечаток', uk: 'Відбиток' },
      },
    ],
    handler: async ({ input, req }) => {
      const { runHeavyModeration } = await import('./heavy');
      await runHeavyModeration(req.payload, input);
      return { output: {} };
    },
  },
];
let registered = false;
export function registerModerationListeners() {
  if (registered) return;
  registered = true;
  onDomainEvent(async (event) => {
    if (
      (event.collection !== 'threads' && event.collection !== 'posts_forum') ||
      event.operation === 'delete' ||
      event.doc.moderationApprovedAt ||
      !Array.isArray(event.doc.images) ||
      !event.doc.images.length ||
      typeof event.doc.moderationFingerprint !== 'string'
    )
      return;
    if (
      event.operation === 'update' &&
      event.doc.moderationFingerprint === event.previousDoc?.moderationFingerprint &&
      JSON.stringify(event.doc.images) === JSON.stringify(event.previousDoc?.images)
    )
      return;
    await event.req.payload.jobs.queue({
      task: 'moderation-heavy',
      req: event.req,
      overrideAccess: true,
      input: {
        collection: event.collection,
        recordId: Number(event.id),
        fingerprint: event.doc.moderationFingerprint,
      },
    });
  });
}

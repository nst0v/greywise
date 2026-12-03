import { portal } from '@/config/portal';
import { onDomainEvent } from '@/lib/events';

import type { TaskConfig } from 'payload';

export const accountTasks: TaskConfig[] = [
  {
    slug: 'account-anonymize',
    retries: { attempts: 5, backoff: { type: 'exponential', delay: 60_000 } },
    inputSchema: [
      { name: 'userId', type: 'number', required: true, label: { ru: 'Участник', uk: 'Учасник' } },
      {
        name: 'deletedAt',
        type: 'date',
        required: true,
        label: { ru: 'Запрошено удаление', uk: 'Надіслано запит на видалення' },
      },
    ],
    handler: async ({ input, req }) => {
      const { anonymizeAccount } = await import('./lifecycle');
      await anonymizeAccount(req.payload, input);
      return { output: {} };
    },
  },
  {
    slug: 'account-export',
    retries: { attempts: 3, backoff: { type: 'exponential', delay: 60_000 } },
    inputSchema: [
      { name: 'userId', type: 'number', required: true, label: { ru: 'Участник', uk: 'Учасник' } },
    ],
    handler: async ({ input, req }) => {
      const { buildAccountExport } = await import('./lifecycle');
      await buildAccountExport(req.payload, input);
      return { output: {} };
    },
  },
  {
    slug: 'account-export-cleanup',
    retries: 5,
    inputSchema: [{ name: 'key', type: 'text', required: true, label: { ru: 'Файл', uk: 'Файл' } }],
    handler: async ({ input }) => {
      const { deleteAccountExport } = await import('./lifecycle');
      await deleteAccountExport(input);
      return { output: {} };
    },
  },
];
let registered = false;
export function registerAccountListeners() {
  if (registered) return;
  registered = true;
  onDomainEvent(async (event) => {
    if (
      event.collection !== 'users' ||
      typeof event.doc.deletedAt !== 'string' ||
      event.doc.deletedAt === event.previousDoc?.deletedAt
    )
      return;
    await event.req.payload.jobs.queue({
      task: 'account-anonymize',
      input: { userId: Number(event.id), deletedAt: event.doc.deletedAt },
      waitUntil: new Date(Date.parse(event.doc.deletedAt) + portal.deletionGraceDays * 86_400_000),
      overrideAccess: true,
      req: event.req,
    });
  });
}

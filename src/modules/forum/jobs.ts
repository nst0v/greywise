import { z } from 'zod';

import type { TaskConfig } from 'payload';

export const forumTasks: TaskConfig[] = [
  {
    slug: 'forum-hot-scores',
    schedule: [{ cron: '*/5 * * * *', queue: 'default' }],
    retries: 3,
    handler: async ({ req }) => {
      const { recomputeHotScores } = await import('./hot');
      await recomputeHotScores(req.payload);
      return { output: {} };
    },
  },
  {
    slug: 'forum-notification',
    retries: { attempts: 5, backoff: { type: 'exponential', delay: 5000 } },
    inputSchema: [
      { name: 'collection', type: 'text', required: true, label: { ru: 'Раздел', uk: 'Розділ' } },
      { name: 'recordId', type: 'number', required: true, label: { ru: 'Запись', uk: 'Запис' } },
    ],
    handler: async ({ input, req }) => {
      const data = z
        .object({
          collection: z.enum(['threads', 'posts_forum', 'reactions']),
          recordId: z.number().int().positive(),
        })
        .parse(input);
      const { notifyForum } = await import('./notifications');
      await notifyForum(req.payload, data.collection, data.recordId);
      return { output: {} };
    },
  },
];

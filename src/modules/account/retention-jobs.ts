import type { TaskConfig } from 'payload';

export const retentionTasks: TaskConfig[] = [
  {
    slug: 'privacy-retention',
    retries: 5,
    schedule: [{ cron: '15 * * * *', queue: 'default' }],
    handler: async ({ req }) => {
      const { maintainRetention } = await import('./retention');
      await maintainRetention(req.payload);
      return { output: {} };
    },
  },
];

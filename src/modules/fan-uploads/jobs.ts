import { z } from 'zod';

import type { TaskConfig } from 'payload';

const inputSchema = [
  {
    name: 'uploadId',
    type: 'number' as const,
    required: true,
    label: { ru: 'Работа', uk: 'Робота' },
  },
  { name: 'sessionId', type: 'number' as const, label: { ru: 'Загрузка', uk: 'Завантаження' } },
];
export const fanUploadTasks: TaskConfig[] = [
  {
    slug: 'fan-upload-process',
    retries: 3,
    inputSchema,
    handler: async ({ req, input }) => {
      const data = z
        .object({
          uploadId: z.number().int().positive(),
          sessionId: z.number().int().nonnegative().default(0),
        })
        .parse(input);
      const { processFanUpload } = await import('./processing');
      await processFanUpload(req.payload, data.uploadId, data.sessionId);
      return { output: {} };
    },
  },
  {
    slug: 'fan-upload-cleanup',
    retries: 3,
    schedule: [{ cron: '0 * * * *', queue: 'default' }],
    inputSchema: inputSchema.map((field) => ({ ...field, required: false })),
    handler: async ({ req, input }) => {
      const data = z
        .object({ uploadId: z.number().int().positive().optional() })
        .parse(input ?? {});
      if (data.uploadId) {
        const { cleanupFanUpload } = await import('./processing');
        await cleanupFanUpload(req.payload, data.uploadId);
      } else {
        const { expireUploadSessions } = await import('./expiry');
        await expireUploadSessions(req.payload);
      }
      return { output: {} };
    },
  },
  {
    slug: 'fan-upload-notify',
    retries: 3,
    inputSchema: [
      ...inputSchema,
      { name: 'kind', type: 'text', required: true, label: { ru: 'Событие', uk: 'Подія' } },
    ],
    handler: async ({ req, input }) => {
      const data = z
        .object({
          uploadId: z.number().int().positive(),
          kind: z.enum(['approved', 'rejected', 'milestone', 'editorPick']),
        })
        .parse(input);
      const { notifyFanUpload } = await import('./notifications');
      await notifyFanUpload(req.payload, data.uploadId, data.kind);
      return { output: {} };
    },
  },
];

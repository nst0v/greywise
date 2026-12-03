import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { badgeInputSchema } from './schemas';
import { rewardCollections } from './source-policy';

import type { TaskConfig } from 'payload';

const sourceSchema = z.object({
  collection: z.enum(rewardCollections),
  recordId: z.number().int().positive(),
  revoke: z.boolean(),
  ownerId: z.number().int().positive().optional(),
  occurredAt: z.iso.datetime(),
});
export const badgeTasks: TaskConfig[] = [
  {
    slug: 'badge-source',
    retries: 5,
    inputSchema: [
      {
        name: 'collection',
        type: 'text',
        required: true,
        label: { ru: 'Источник', uk: 'Джерело' },
      },
      { name: 'recordId', type: 'number', required: true, label: { ru: 'Запись', uk: 'Запис' } },
      { name: 'ownerId', type: 'number', label: { ru: 'Автор', uk: 'Автор' } },
      {
        name: 'revoke',
        type: 'checkbox',
        required: true,
        label: { ru: 'Отозвать', uk: 'Відкликати' },
      },
      {
        name: 'occurredAt',
        type: 'date',
        required: true,
        label: { ru: 'Время события', uk: 'Час події' },
      },
    ],
    handler: async ({ input, req }) => {
      const { processBadgeEvent, revokeBadgeSubject } = await import('./engine');
      const { badgeFactsForSource } = await import('./source');
      const data = sourceSchema.parse(input);
      if (data.revoke)
        await revokeBadgeSubject(
          req.payload,
          data.collection,
          data.recordId,
          data.occurredAt,
          data.ownerId,
        );
      else
        for (const fact of await badgeFactsForSource(
          req.payload,
          data.collection,
          data.recordId,
          data.occurredAt,
        ))
          await processBadgeEvent(req.payload, fact);
      return { output: {} };
    },
  },
  {
    slug: 'badge-event',
    retries: 5,
    inputSchema: [
      { name: 'event', type: 'json', required: true, label: { ru: 'Событие', uk: 'Подія' } },
    ],
    handler: async ({ input, req }) => {
      const { processBadgeEvent } = await import('./engine');
      const { event } = z.object({ event: badgeInputSchema }).parse(input);
      await processBadgeEvent(req.payload, event);
      return { output: {} };
    },
  },
  {
    slug: 'badge-listen',
    retries: 5,
    inputSchema: [
      { name: 'userId', type: 'number', required: true, label: { ru: 'Участник', uk: 'Учасник' } },
      { name: 'trackId', type: 'number', required: true, label: { ru: 'Трек', uk: 'Трек' } },
      {
        name: 'occurredAt',
        type: 'date',
        required: true,
        label: { ru: 'Время прослушивания', uk: 'Час прослуховування' },
      },
    ],
    handler: async ({ input, req }) => {
      const data = z
        .object({
          userId: z.number().int().positive(),
          trackId: z.number().int().positive(),
          occurredAt: z.iso.datetime(),
        })
        .parse(input);
      const { processBadgeEvent } = await import('./engine');
      const { releaseDayFact } = await import('./source');
      const fact = await releaseDayFact(req.payload, data.trackId, data.userId, data.occurredAt);
      if (fact) await processBadgeEvent(req.payload, fact);
      return { output: {} };
    },
  },
  {
    slug: 'badge-refresh',
    retries: 3,
    schedule: [{ cron: '10 * * * *', queue: 'default' }],
    handler: async ({ req }) => {
      const { reevaluateBadges } = await import('./engine');
      const { awardWeeklyCommenter } = await import('./weekly');
      await awardWeeklyCommenter(req.payload);
      let after = 0;
      for (;;) {
        const result = await req.payload.db.drizzle.execute(
          sql`SELECT id FROM users WHERE id>${after} AND deleted_at IS NULL AND anonymized_at IS NULL AND banned_at IS NULL ORDER BY id LIMIT 100`,
        );
        const users = z
          .array(z.object({ id: z.coerce.number().int().positive() }))
          .parse(result.rows);
        for (const user of users) {
          after = user.id;
          await reevaluateBadges(req.payload, user.id);
        }
        if (users.length < 100) break;
      }
      return { output: {} };
    },
  },
];

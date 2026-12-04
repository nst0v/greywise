import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { env } from '@/lib/env';
import { onDomainEvent } from '@/lib/events';

import { advertisingCopy } from './copy';

import type { Payload, TaskConfig } from 'payload';

const inputSchema = z.object({ leadId: z.number().int().positive() });
const receiptsSchema = z.array(z.string());
export async function notifyAdLead(payload: Payload, leadId: number) {
  const { sendTelegramNotification } = await import('@/modules/notifications/telegram-api');
  const lead = await payload.findByID({
    collection: 'adRequests',
    id: leadId,
    overrideAccess: true,
    depth: 0,
  });
  const receipts = new Set(receiptsSchema.catch([]).parse(lead.deliveryReceipts));
  // Delivery receipts survive retries; a lost provider acknowledgement can still cause a duplicate.
  async function record(key: string) {
    receipts.add(key);
    await payload.db.drizzle.execute(
      sql`UPDATE ad_requests SET delivery_receipts=${JSON.stringify([...receipts])}::jsonb WHERE id=${leadId}`,
    );
  }
  let page = 1;
  let failed = false;
  for (;;) {
    const artists = await payload.find({
      collection: 'users',
      overrideAccess: true,
      depth: 0,
      page,
      limit: 25,
      where: {
        roles: { contains: 'artist' },
        bannedAt: { exists: false },
        deletedAt: { exists: false },
      },
      select: { locale: true, email: true },
    });
    for (const artist of artists.docs) {
      const copy = advertisingCopy(artist.locale);
      const href = new URL(
        `/admin/collections/adRequests/${leadId}`,
        env.NEXT_PUBLIC_SITE_URL,
      ).toString();
      const key = `email:${artist.id}`;
      if (!receipts.has(key)) {
        try {
          await payload.sendEmail({
            to: artist.email,
            subject: copy.noticeTitle,
            text: `${copy.noticeTitle}\n${lead.company}\n${copy.open}: ${href}`,
          });
          await record(key);
        } catch {
          failed = true;
        }
      }
      try {
        const links = await payload.find({
          collection: 'telegramLinks',
          overrideAccess: true,
          depth: 0,
          limit: 1,
          where: { user: { equals: artist.id }, enabled: { equals: true } },
        });
        const chat = links.docs[0]?.chatId;
        const telegramKey = `telegram:${artist.id}`;
        if (chat && !receipts.has(telegramKey)) {
          const sent = await sendTelegramNotification(payload, {
            userId: artist.id,
            chatId: chat,
            text: `${copy.noticeTitle}\n${lead.company}`,
            action: copy.open,
            href,
          });
          if (sent === 'sent') await record(telegramKey);
        }
      } catch {
        failed = true;
      }
    }
    if (!artists.hasNextPage) break;
    page++;
  }
  if (failed) throw new Error('advertising_delivery_failed');
}
export const advertisingTasks: TaskConfig[] = [
  {
    slug: 'advertising-lead',
    retries: { attempts: 5, backoff: { type: 'exponential', delay: 60000 } },
    inputSchema: [
      { name: 'leadId', type: 'number', required: true, label: { ru: 'Заявка', uk: 'Запит' } },
    ],
    handler: async ({ input, req }) => {
      await notifyAdLead(req.payload, inputSchema.parse(input).leadId);
      return { output: {} };
    },
  },
];
let registered = false;
export function registerAdvertisingListeners() {
  if (registered) return;
  registered = true;
  onDomainEvent(async (event) => {
    if (
      event.req.context.skipAdLeadNotification === true ||
      event.collection !== 'adRequests' ||
      event.type !== 'record.changed' ||
      event.operation !== 'create'
    )
      return;
    await event.req.payload.jobs.queue({
      task: 'advertising-lead',
      input: { leadId: Number(event.id) },
      req: event.req,
      overrideAccess: true,
    });
  });
}

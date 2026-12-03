import { sql } from '@payloadcms/db-postgres';

import { onDomainEvent } from '@/lib/events';

import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { PayloadRequest, TaskConfig } from 'payload';

export async function syncSubscriptionRole(req: PayloadRequest, userId: number): Promise<void> {
  const transactionID = await req.transactionID;
  const session = transactionID ? req.payload.db.sessions?.[String(transactionID)] : undefined;
  if (!session) throw new Error('Subscription roles require the event transaction.');
  const transaction = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
  await transaction.execute(sql`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`);
  const user = await req.payload.findByID({
    collection: 'users',
    id: userId,
    req,
    overrideAccess: true,
    depth: 0,
  });
  const now = new Date().toISOString();
  const subscriptions = await req.payload.count({
    collection: 'subscriptions',
    req,
    overrideAccess: true,
    where: {
      and: [
        { user: { equals: userId } },
        { status: { equals: 'active' } },
        { 'plan.isActive': { equals: true } },
        { currentPeriodStart: { less_than_equal: now } },
        { currentPeriodEnd: { greater_than: now } },
      ],
    },
  });
  const vip = subscriptions.totalDocs > 0;
  if (user.roles.includes('vip') === vip) return;
  const previous = req.context.subscriptionEvent;
  req.context.subscriptionEvent = true;
  try {
    await req.payload.update({
      collection: 'users',
      id: userId,
      req,
      overrideAccess: true,
      depth: 0,
      data: { roles: vip ? [...user.roles, 'vip'] : user.roles.filter((role) => role !== 'vip') },
    });
  } finally {
    req.context.subscriptionEvent = previous;
  }
}

let registered = false;
export function registerSubscriptionListener(): void {
  if (registered) return;
  registered = true;
  onDomainEvent(async (event) => {
    if (event.collection !== 'subscriptions') return;
    const ids = new Set<number>();
    for (const doc of [event.doc, event.previousDoc]) {
      const value: unknown = doc?.user;
      const id: unknown = value && typeof value === 'object' ? Reflect.get(value, 'id') : value;
      if (typeof id === 'number') ids.add(id);
    }
    for (const id of ids) await syncSubscriptionRole(event.req, id);
  });
}

export const expireSubscriptionsTask: TaskConfig = {
  slug: 'expireSubscriptions',
  schedule: [{ cron: '* * * * *', queue: 'default' }],
  handler: async ({ req }) => {
    await req.payload.update({
      collection: 'subscriptions',
      req,
      overrideAccess: true,
      where: {
        and: [
          { status: { equals: 'active' } },
          { currentPeriodEnd: { less_than_equal: new Date().toISOString() } },
        ],
      },
      data: { status: 'expired' },
      limit: 100,
    });
    return { output: {} };
  },
};

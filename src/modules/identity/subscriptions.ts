import { sql } from '@payloadcms/db-postgres';
import { APIError } from 'payload';

import { getAdminMessages } from '@/i18n/admin';
import { onDomainEvent } from '@/lib/events';
import { getLevel } from '@/modules/entitlements';

import type { User } from '@/payload-types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { CollectionBeforeDeleteHook, PayloadRequest } from 'payload';

export async function syncSubscriptionRole(req: PayloadRequest, userId: number): Promise<User> {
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
  const vip = (await getLevel({ ...req, user: { ...user, collection: 'users' } })) > 0;
  if (user.roles.includes('vip') === vip) return user;
  const previous = req.context.subscriptionEvent;
  req.context.subscriptionEvent = true;
  try {
    return await req.payload.update({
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
    if (
      event.collection === 'users' &&
      event.operation === 'update' &&
      event.req.context.subscriptionEvent !== true
    ) {
      const changed = ['bannedAt', 'deletedAt', 'anonymizedAt', 'roles'].some(
        (key) =>
          JSON.stringify(event.doc[key] ?? null) !==
          JSON.stringify(event.previousDoc?.[key] ?? null),
      );
      if (changed)
        event.doc.roles = (await syncSubscriptionRole(event.req, Number(event.id))).roles;
      return;
    }
    if (
      event.collection === 'plans' &&
      event.operation === 'update' &&
      ['isActive', 'level'].some((key) => event.doc[key] !== event.previousDoc?.[key])
    ) {
      const transactionID = await event.req.transactionID;
      const session = transactionID
        ? event.req.payload.db.sessions?.[String(transactionID)]
        : undefined;
      if (!session) throw new Error('Plan entitlement updates require a transaction.');
      const db = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
      let after = 0;
      for (;;) {
        const users = await db.execute(
          sql`SELECT DISTINCT user_id AS id FROM subscriptions WHERE plan_id=${Number(event.id)} AND user_id>${after} ORDER BY user_id LIMIT 100`,
        );
        if (!users.rows.length) break;
        for (const row of users.rows) {
          if (typeof row.id !== 'number') throw new Error('Invalid subscription owner.');
          after = row.id;
          await syncSubscriptionRole(event.req, after);
        }
      }
      return;
    }
    if (event.collection !== 'subscriptions') return;
    const ids = new Set<number>();
    for (const doc of [event.doc, event.previousDoc]) {
      const value: unknown = doc?.user;
      const id: unknown = value && typeof value === 'object' ? Reflect.get(value, 'id') : value;
      if (typeof id === 'number') ids.add(id);
    }
    for (const id of [...ids].sort((a, b) => a - b)) await syncSubscriptionRole(event.req, id);
  });
}

export const protectReferencedPlan: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const subscriptions = await req.payload.count({
    collection: 'subscriptions',
    req,
    overrideAccess: true,
    where: { or: [{ plan: { equals: id } }, { nextPlan: { equals: id } }] },
  });
  const gifts = subscriptions.totalDocs
    ? null
    : await req.payload.count({
        collection: 'giftSubscriptions',
        req,
        overrideAccess: true,
        where: { plan: { equals: id } },
      });
  if (subscriptions.totalDocs || gifts?.totalDocs) {
    const messages = getAdminMessages(req.i18n.language);
    throw new APIError(messages.schema.planInUse, 409);
  }
};

import { sql } from '@payloadcms/db-postgres';

import type { Payload } from 'payload';

// The reward ledger and notification delivery records require their owner to exist.
export async function clearMapRewards(payload: Payload, ids: number[]) {
  if (!ids.length) return;
  const owners = sql.join(
    ids.map((id) => sql`${id}`),
    sql`,`,
  );
  const notices = sql`SELECT id FROM notifications WHERE user_id IN (${owners})`;
  await payload.db.drizzle.transaction(async (db) => {
    await db.execute(sql`
      DELETE FROM payload_jobs WHERE task_slug = 'notification-deliver'
        AND input->>'notificationId' IN (SELECT id::text FROM (${notices}) n)
    `);
    await db.execute(
      sql`DELETE FROM notification_deliveries WHERE notification_id IN (${notices})`,
    );
    await db.execute(sql`DELETE FROM notifications WHERE user_id IN (${owners})`);
    await db.execute(sql`DELETE FROM user_badges WHERE user_id IN (${owners})`);
    await db.execute(sql`DELETE FROM xp_events WHERE user_id IN (${owners})`);
    await db.execute(sql`DELETE FROM badge_events WHERE user_id IN (${owners})`);
  });
}

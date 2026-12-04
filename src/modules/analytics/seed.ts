import { sql } from '@payloadcms/db-postgres';

import type { Payload } from 'payload';

export async function seedShortLinks(payload: Payload) {
  await payload.db.drizzle.execute(sql`
    INSERT INTO short_links (slug,target_path,clicks)
    VALUES ('music','/music',0),('club','/fans',0),('courses','/courses',0)
    ON CONFLICT (slug) DO NOTHING
  `);
}

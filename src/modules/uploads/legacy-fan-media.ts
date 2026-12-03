import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { isStaff } from '@/access';

import type { Access, Where } from 'payload';

// Old fan uploads used public Media; their original file route must follow moderation too.
export const readLegacyFanMedia: Access = async ({ req }): Promise<boolean | Where> => {
  if (isStaff(req.user)) return true;
  const rows = await req.payload.db.drizzle.execute(sql`
    SELECT DISTINCT unnest(ARRAY[media_id,poster_id]) AS id FROM fan_uploads
    WHERE (status <> 'approved' OR deleted_at IS NOT NULL OR is_adult=true)
      AND (${req.user?.id ?? null}::integer IS NULL OR author_id<>${req.user?.id ?? null}::integer)
  `);
  const ids = z
    .array(z.object({ id: z.number().nullable() }))
    .parse(rows.rows)
    .flatMap((row) => (row.id === null ? [] : [row.id]));
  return ids.length ? { id: { not_in: ids } } : true;
};

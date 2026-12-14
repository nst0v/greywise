import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { supportedImageTypes } from '@/modules/uploads/validation';

import type { PayloadRequest, Where } from 'payload';

// Payload also applies this relationship filter when validating a post on the server.
export async function postCoverOptions(req: PayloadRequest): Promise<Where> {
  // Legacy fan files live in Media. Only the demo reuses editorial art as public posters.
  const result = await req.payload.db.drizzle.execute(sql`
    SELECT DISTINCT unnest(ARRAY[media_id, poster_id]) AS id FROM fan_uploads
    WHERE (media_id IS NOT NULL OR poster_id IS NOT NULL)
      AND (demo IS NOT TRUE OR status <> 'approved' OR deleted_at IS NOT NULL OR is_adult)
  `);
  const blocked = z
    .array(z.object({ id: z.number().nullable() }))
    .parse(result.rows)
    .flatMap(({ id }) => (id === null ? [] : [id]));
  return {
    mimeType: { in: [...supportedImageTypes] },
    uploadedBy: { exists: false },
    filename: { exists: true },
    ...(blocked.length ? { id: { not_in: blocked } } : {}),
  };
}

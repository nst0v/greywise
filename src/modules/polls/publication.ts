import { sql } from '@payloadcms/db-postgres';
import { APIError } from 'payload';
import { z } from 'zod';

import { getAdminMessages } from '@/i18n/admin';

import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { CollectionBeforeChangeHook } from 'payload';

const options = z
  .array(z.object({ id: z.string().nullish(), label: z.string().trim().min(1).max(100) }))
  .min(2)
  .max(8)
  .refine(
    (rows) =>
      new Set(rows.map(({ label }) => label.normalize('NFKC').toLowerCase())).size === rows.length,
  );

export const guardPollPublication: CollectionBeforeChangeHook = async ({
  data,
  originalDoc,
  req,
}) => {
  const values: Record<string, unknown> = { ...originalDoc, ...data };
  if (values.deletedAt || values._status !== 'published') return data;
  const parsed = options.safeParse(values.options);
  const end = Date.parse(String(values.endsAt));
  const start = Date.parse(String(values.publishedAt));
  const invalid = () =>
    new APIError(getAdminMessages(req.i18n.language).schema.invalidRelations, 400);
  if (!parsed.success || !Number.isFinite(end) || end <= start) throw invalid();

  // Serialize publication with votes. A draft can keep changing while its live
  // version is open, so compare against the published rows, never that draft.
  if (!originalDoc?.id) return data;
  const transactionID = await req.transactionID;
  const db = req.payload.db.sessions?.[String(transactionID)]?.db as
    Pick<PostgresAdapter['drizzle'], 'execute'> | undefined;
  if (!db) throw invalid();
  await db.execute(sql`SELECT id FROM polls WHERE id=${originalDoc.id} FOR UPDATE`);
  const count = await req.payload.count({
    collection: 'pollVotes',
    where: { poll: { equals: originalDoc.id } },
    req,
    overrideAccess: true,
  });
  if (!count.totalDocs) return data;

  const live = await req.payload.findByID({
    collection: 'polls',
    id: originalDoc.id,
    req,
    depth: 0,
    draft: false,
    trash: true,
    fallbackLocale: false,
    overrideAccess: true,
  });
  const previous = options.safeParse(live.options);
  if (
    !previous.success ||
    parsed.data.length !== previous.data.length ||
    parsed.data.some(
      (row, i) => row.id !== previous.data[i]?.id || row.label !== previous.data[i]?.label,
    ) ||
    live.title !== values.title ||
    end !== Date.parse(live.endsAt)
  )
    throw invalid();
  return data;
};

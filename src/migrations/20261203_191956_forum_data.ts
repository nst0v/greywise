import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';

import { syncContentThread } from '../modules/forum/content-threads';
import { seedForumCategories } from '../modules/forum/seed';

export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  req.context.badgesInternal = true;
  // Later collections are not in the lock table yet during a fresh migration chain.
  const locking = payload.collections.forumCategories.config.lockDocuments;
  payload.collections.forumCategories.config.lockDocuments = false;
  try {
    await seedForumCategories(payload, req);
  } finally {
    payload.collections.forumCategories.config.lockDocuments = locking;
  }
  for (const collection of ['videos', 'tracks', 'events', 'posts', 'news'] as const) {
    let page = 1;
    while (true) {
      const records = await payload.find({
        collection,
        req,
        overrideAccess: true,
        depth: 0,
        // Payload includes IDs automatically. Avoid reading fields added by later migrations.
        select: { createdAt: true },
        page,
        limit: 100,
      });
      for (const record of records.docs)
        await syncContentThread(payload, req, collection, record.id);
      if (!records.hasNextPage) break;
      page++;
    }
  }
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`UPDATE threads SET linked_published=true`);
}

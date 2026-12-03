import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';

import { forumSourceCollections, syncContentThread } from '../modules/forum/content-threads';
import { seedForumCategories } from '../modules/forum/seed';

export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await seedForumCategories(payload, req);
  for (const collection of forumSourceCollections) {
    let page = 1;
    while (true) {
      const records = await payload.find({
        collection,
        req,
        overrideAccess: true,
        depth: 0,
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

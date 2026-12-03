import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`CREATE SEQUENCE IF NOT EXISTS fan_purchase_number_seq;
    UPDATE badges SET criteria='{"type":"counter","event":"TopCommenter","threshold":1}'::jsonb
    WHERE code='top-commenter' AND criteria='{"type":"counter","event":"ReplyCreated","threshold":20,"windowDays":7}'::jsonb;
    UPDATE badges_locales SET description='Больше всего одобренных ответов за неделю.'
      WHERE _parent_id IN (SELECT id FROM badges WHERE code='top-commenter') AND _locale='ru'
      AND description='20 ответов за последние семь дней.';
    UPDATE badges_locales SET description='Найбільше схвалених відповідей за тиждень.'
      WHERE _parent_id IN (SELECT id FROM badges WHERE code='top-commenter') AND _locale='uk'
      AND description='20 відповідей за останній тиждень.';`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`DROP SEQUENCE IF EXISTS fan_purchase_number_seq`);
}

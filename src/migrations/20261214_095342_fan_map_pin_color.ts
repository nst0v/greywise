import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE fan_map_pins ADD COLUMN color text NOT NULL DEFAULT 'red'
      CHECK (color IN ('red', 'pink', 'gold', 'teal', 'blue', 'violet'));

    UPDATE fan_map_pins p
    SET color = (ARRAY['red', 'pink', 'gold', 'teal', 'blue', 'violet'])[1 + (sample.n - 200) % 6]
    FROM generate_series(200, 259) AS sample(n)
    JOIN users u ON u.email = 'demo-fan-' || sample.n || '@greywiese.invalid'
    WHERE u.demo IS TRUE AND p.user_id = u.id;
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`ALTER TABLE fan_map_pins DROP COLUMN color`);
}

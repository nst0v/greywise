import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE fan_map_pins
      ADD COLUMN show_author boolean NOT NULL DEFAULT false,
      ADD COLUMN description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 140);

    -- Only the fictional seed accounts have pre-attributed pins.
    UPDATE fan_map_pins p SET show_author = true
    FROM generate_series(200, 259) AS sample(n)
    JOIN users u ON u.email = 'demo-fan-' || sample.n || '@greywiese.invalid'
    WHERE u.demo IS TRUE AND p.user_id = u.id;
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE fan_map_pins DROP COLUMN description, DROP COLUMN show_author;
  `);
}

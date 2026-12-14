import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  // Only aggregated coordinates are public. Keep ownership outside Payload's generic read APIs.
  await db.execute(sql`
    CREATE TABLE fan_map_pins (
      user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      lat real NOT NULL CHECK (lat BETWEEN -90 AND 90 AND lat * 2 = round(lat * 2)),
      lng real NOT NULL CHECK (lng BETWEEN -180 AND 180 AND lng * 2 = round(lng * 2))
    );
    CREATE INDEX fan_map_pins_position_idx ON fan_map_pins (lat, lng);
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`DROP TABLE fan_map_pins`);
}

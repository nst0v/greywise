import { drizzle } from '@payloadcms/db-postgres/drizzle/node-postgres';
import { Client } from 'pg';
import { expect, it } from 'vitest';

import { env } from '@/lib/env';
import { seedFanMap } from '@/modules/demo/fan-map';
import { pinColors } from '@/modules/fan-map/schema';

it('cycles colors for fictional map pins and preserves edits and removals', async () => {
  const uri = new URL(env.DATABASE_URI);
  if (env.NODE_ENV !== 'test' || !['localhost', '127.0.0.1', '[::1]'].includes(uri.hostname))
    throw new Error('Demo map verification requires a local test connection.');
  const client = new Client({ connectionString: env.DATABASE_URI, connectionTimeoutMillis: 2000 });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL search_path = pg_temp');
    await client.query(`
      CREATE TEMP TABLE users (
        id integer PRIMARY KEY, email text UNIQUE, demo boolean, deleted_at date,
        anonymized_at date, banned_at date, shadow_banned_at date
      );
      CREATE TEMP TABLE users_roles (parent_id integer, value text);
      CREATE TEMP TABLE fan_map_pins (
        user_id integer PRIMARY KEY REFERENCES users ON DELETE CASCADE,
        lat real NOT NULL CHECK (lat BETWEEN -90 AND 90 AND lat * 2 = round(lat * 2)),
        lng real NOT NULL CHECK (lng BETWEEN -180 AND 180 AND lng * 2 = round(lng * 2)),
        show_author boolean NOT NULL DEFAULT false,
        color text NOT NULL DEFAULT 'red' CHECK (color IN ('red','pink','gold','teal','blue','violet'))
      );
      INSERT INTO users (id,email,demo)
        SELECT i, 'demo-fan-' || i || '@greywiese.invalid', true FROM generate_series(4,303) i;
      INSERT INTO users_roles SELECT id,'fan' FROM users;
      INSERT INTO fan_map_pins (user_id, lat, lng) VALUES (4,1,2);
    `);
    const db = drizzle(client);
    expect(await seedFanMap(db)).toEqual({ inserted: 60 });
    expect(
      (await client.query('SELECT count(*)::int AS credited FROM fan_map_pins WHERE show_author'))
        .rows,
    ).toEqual([{ credited: 60 }]);
    const positions = await client.query(
      'SELECT DISTINCT lat,lng FROM fan_map_pins WHERE user_id >= 200',
    );
    expect(positions.rows).toHaveLength(60);
    const colors = await client.query(
      'SELECT user_id, color FROM fan_map_pins WHERE user_id >= 200 ORDER BY user_id',
    );
    expect(colors.rows).toEqual(
      Array.from({ length: 60 }, (_, index) => ({
        user_id: 200 + index,
        color: pinColors[index % pinColors.length],
      })),
    );
    await client.query(`
      UPDATE fan_map_pins SET lat=1,lng=2,color='violet',show_author=false WHERE user_id=200;
      DELETE FROM fan_map_pins WHERE user_id=201;
    `);
    expect(await seedFanMap(db)).toEqual({ inserted: 0 });
    expect(
      (await client.query('SELECT * FROM fan_map_pins WHERE user_id <= 201 ORDER BY user_id')).rows,
    ).toEqual([
      { user_id: 4, lat: 1, lng: 2, color: 'red', show_author: false },
      { user_id: 200, lat: 1, lng: 2, color: 'violet', show_author: false },
    ]);
    await client.query(`
      DELETE FROM fan_map_pins WHERE user_id >= 200;
      UPDATE users SET demo=false WHERE id=200;
      UPDATE users SET email='other@example.invalid' WHERE id=201;
      UPDATE users SET deleted_at=current_date WHERE id=202;
      UPDATE users SET anonymized_at=current_date WHERE id=203;
      UPDATE users SET banned_at=current_date WHERE id=204;
      UPDATE users SET shadow_banned_at=current_date WHERE id=205;
      UPDATE users_roles SET value='artist' WHERE parent_id=206;
    `);
    expect(await seedFanMap(db)).toEqual({ inserted: 53 });
    expect(
      (
        await client.query(
          'SELECT user_id, color FROM fan_map_pins WHERE user_id <= 207 ORDER BY user_id',
        )
      ).rows,
    ).toEqual([
      { user_id: 4, color: 'red' },
      { user_id: 207, color: 'pink' },
    ]);
  } finally {
    await client.query('ROLLBACK');
    await client.end();
  }
});

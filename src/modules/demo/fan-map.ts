import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { env } from '@/lib/env';
import { coloredPin, pinColors } from '@/modules/fan-map/schema';

import { assertDemoDatabase } from './guard';

import type { PostgresAdapter } from '@payloadcms/db-postgres';

// Fictional placements near cities. Keep the two interactive demo logins (4 and 7) unpinned.
const locations = [
  // North America
  [61.5, -150],
  [49.5, -123],
  [51, -114],
  [38, -122.5],
  [39.5, -105],
  [41.5, -87.5],
  [33, -97],
  [26, -80.5],
  [41, -74],
  [47, -71],
  [19.5, -99],
  // South America
  [4.5, -74],
  [-12, -77],
  [-3, -60],
  [-23.5, -46.5],
  [-13, -39],
  [-34.5, -58.5],
  [-33.5, -70.5],
  // Europe and the Caucasus
  [64, -22],
  [53.5, -6.5],
  [60, 11],
  [40.5, -3.5],
  [49, 2.5],
  [42, 12.5],
  [52.5, 13.5],
  [52, 21],
  [50.5, 30.5],
  [46.5, 30.5],
  [40.5, 29],
  [56, 37.5],
  [60, 30.5],
  [41.5, 45],
  // Asia
  [25, 55.5],
  [43, 77],
  [55, 83],
  [43.5, 132],
  [48, 107],
  [28.5, 77],
  [13, 77.5],
  [14, 100.5],
  [-6.5, 107],
  [14.5, 121],
  [23, 114],
  [40, 116.5],
  [35.5, 139.5],
  [62, 129.5],
  // Africa
  [31.5, -8],
  [14.5, -17],
  [30, 31],
  [6.5, 3],
  [9, 39],
  [-1.5, 37],
  [-26, 28],
  [-34, 18.5],
  [-19, 47.5],
  // Oceania
  [-32, 116],
  [-34.5, 138.5],
  [-34, 151],
  [-17, 145.5],
  [-37, 175],
] as const;

export async function seedFanMap(db: Pick<PostgresAdapter['drizzle'], 'execute'>) {
  assertDemoDatabase(env.DATABASE_URI, env.NODE_ENV, 'participation');
  const pins = locations.map(([lat, lng], index) => ({
    email: `demo-fan-${200 + index}@greywiese.invalid`,
    ...coloredPin.parse({ lat, lng, color: pinColors[index % pinColors.length] }),
  }));
  // Preserve moves, color changes and removals when the preview already contains this sample.
  const result = await db.execute(sql`
    WITH sample AS (
      SELECT u.id, p.lat, p.lng, p.color
      FROM jsonb_to_recordset(${JSON.stringify(pins)}::jsonb) p(email text, lat real, lng real, color text)
      JOIN users u ON u.email = p.email
      WHERE u.demo IS TRUE AND u.deleted_at IS NULL AND u.anonymized_at IS NULL
        AND u.banned_at IS NULL AND u.shadow_banned_at IS NULL
        AND EXISTS (SELECT 1 FROM users_roles r WHERE r.parent_id = u.id AND r.value = 'fan')
    )
    INSERT INTO fan_map_pins (user_id, lat, lng, color, show_author)
    SELECT id, lat, lng, color, true FROM sample
    WHERE NOT EXISTS (SELECT 1 FROM sample s JOIN fan_map_pins f ON f.user_id = s.id)
    ON CONFLICT (user_id) DO NOTHING
  `);
  return { inserted: result.rowCount ?? 0 };
}

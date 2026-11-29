import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { getPayloadClient } from '@/lib/payload';
import { pingRedis } from '@/lib/redis';
import { checkStorage } from '@/lib/s3';

import type { HealthProbes } from './service';

export const healthProbes: HealthProbes = {
  db: async () => {
    const payload = await getPayloadClient();
    await payload.db.drizzle.execute(sql`SELECT 1`);
  },
  redis: pingRedis,
  storage: checkStorage,
};

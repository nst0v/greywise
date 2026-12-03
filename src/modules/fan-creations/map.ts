import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { getPayloadClient } from '@/lib/payload';
import { AuthError } from '@/modules/auth/errors';

import { findFanCity, publicFanCities } from './cities';

import type { Locale } from '@/i18n/config';

export async function listFanCities(locale: Locale, _headers = new Headers()) {
  if (!isEnabled('fanUploads')) throw new AuthError('forbidden', 404);
  const payload = await getPayloadClient();
  const result = await payload.db.drizzle.execute(sql`
    SELECT u.city, count(DISTINCT u.author_id)::int AS "fansCount", count(*)::int AS "uploadsCount"
    FROM fan_uploads u JOIN users a ON a.id=u.author_id
    WHERE u.city IS NOT NULL AND u.deleted_at IS NULL AND u.status='approved' AND u.city_opt_in=true AND coalesce(u.is_adult,false)=false
      AND a.banned_at IS NULL AND a.deleted_at IS NULL AND a.anonymized_at IS NULL
    GROUP BY u.city HAVING count(DISTINCT u.author_id)>=3 ORDER BY count(DISTINCT u.author_id) DESC LIMIT 100
  `);
  const rows = z
    .array(z.object({ city: z.string(), fansCount: z.number(), uploadsCount: z.number() }))
    .parse(result.rows);
  return publicFanCities(rows, locale);
}

export async function cityUpcomingEvents(cityId: string, locale: Locale) {
  const city = findFanCity(cityId);
  if (!city || !(await listFanCities(locale)).some((visible) => visible.id === city.id)) return [];
  const payload = await getPayloadClient();
  const req = await createLocalReq({ locale }, payload);
  const events = await payload.find({
    collection: 'events',
    req,
    overrideAccess: false,
    locale,
    depth: 0,
    limit: 12,
    where: {
      city: { in: [city.id, city.ru, city.uk] },
      startsAt: { greater_than_equal: new Date().toISOString() },
    },
    sort: 'startsAt',
    select: { title: true, slug: true, startsAt: true },
  });
  return events.docs.map((event) => ({
    id: event.id,
    title: event.title,
    slug: event.slug,
    startsAt: event.startsAt,
  }));
}

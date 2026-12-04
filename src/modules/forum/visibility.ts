import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { getEntitlementLevel, isStaff } from '@/access';
import { isEnabled } from '@/config/features';
import { safetyIds } from '@/modules/account/safety-policy';

import type { PayloadRequest } from 'payload';

export async function visibleThreadsSql(req: PayloadRequest, categoryIds: number[]) {
  const level = await getEntitlementLevel(req);
  const blocked = safetyIds(req.user?.blockedUsers);
  const sources = [
    ...(isEnabled('music') ? ['tracks'] : []),
    ...(isEnabled('watch') ? ['videos'] : []),
    ...(isEnabled('events') ? ['events'] : []),
    ...(isEnabled('blog') ? ['posts', 'news'] : []),
  ];
  return sql`t.category_id IN (${sql.join(
    (categoryIds.length ? categoryIds : [0]).map((id) => sql`${id}`),
    sql`, `,
  )}) AND t.deleted_at IS NULL
    AND t.author_id NOT IN (${sql.join(
      (blocked.length ? blocked : [0]).map((id) => sql`${id}`),
      sql`, `,
    )})
    AND (t.linked_collection IS NULL OR t.linked_collection::text IN (${sql.join(
      (sources.length ? sources : ['']).map((source) => sql`${source}`),
      sql`, `,
    )}))
    AND (${isStaff(req.user)} OR (
      (t.status='visible' OR t.author_id=${req.user?.id ?? 0})
      AND coalesce(t.min_level,0)<=${level}
      AND (coalesce(t.is_vip_only,false)=false OR ${level > 0})
      AND (coalesce(t.is_adult,false)=false OR ${Boolean(req.user?.adultConfirmedAt)})
      AND (t.linked_collection IS NULL OR t.linked_published=true)
    ))`;
}

import { clearMapRewards } from './clear-map-rewards';

import type { Payload } from 'payload';

export async function deleteFixtureAccounts(payload: Payload, ids: number[]) {
  if (!ids.length) return;
  await clearMapRewards(payload, ids);
  for (const collection of ['notificationPrefs', 'authAuditLogs'] as const) {
    const result = await payload.delete({
      collection,
      overrideAccess: true,
      where: { user: { in: ids } },
      depth: 0,
    });
    if (result.errors.length) throw new Error(`Could not clear ${collection} fixtures`);
  }
  for (const id of ids)
    await payload.delete({
      collection: 'users',
      id,
      overrideAccess: true,
      depth: 0,
      context: { badgesInternal: true },
    });
}

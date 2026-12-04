import 'server-only';

import { isEditor } from '@/access';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

export async function getBackupStatus(payload: Payload, user: User) {
  if (!isEditor(user)) return null;
  const result = await payload.find({
    collection: 'backupReports',
    overrideAccess: false,
    user,
    depth: 0,
    limit: 1,
    sort: '-completedAt',
    select: { status: true, completedAt: true, restoreTestedAt: true },
  });
  const report = result.docs[0];
  return report
    ? {
        status: report.status,
        completedAt: report.completedAt,
        restoreTestedAt: report.restoreTestedAt ?? null,
      }
    : { status: 'unknown' as const, completedAt: null, restoreTestedAt: null };
}

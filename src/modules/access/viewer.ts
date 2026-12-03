import 'server-only';

import { createLocalReq } from 'payload';

import { getEntitlementLevel } from '@/access';
import { getPayloadClient } from '@/lib/payload';

export async function getContentViewer(headers: Headers) {
  const payload = await getPayloadClient();
  const session = await payload.auth({ headers });
  const candidate = session.user;
  const user =
    candidate && !candidate.bannedAt && !candidate.deletedAt && !candidate.anonymizedAt
      ? candidate
      : null;
  const req = await createLocalReq({ user: user ?? undefined, req: { headers } }, payload);
  const level = user ? await getEntitlementLevel(req) : 0;
  return { payload, req, user, level, gateUser: user ? { id: user.id, level } : null };
}
export type ContentViewer = Awaited<ReturnType<typeof getContentViewer>>;

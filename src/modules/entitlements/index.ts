import { entitlementIdentity, entitledSubscriptions } from './policy';

import type { PayloadRequest } from 'payload';

export async function getLevel(req: PayloadRequest, now = new Date()): Promise<number> {
  if (!entitlementIdentity(req.user) || !req.user) return 0;
  const result = await req.payload.find({
    collection: 'subscriptions',
    req,
    user: req.user,
    overrideAccess: false,
    depth: 1,
    limit: 1,
    sort: '-plan.level',
    where: entitledSubscriptions(req.user.id, now),
    select: { plan: true },
  });
  const plan = result.docs[0]?.plan;
  return plan && typeof plan === 'object' && plan.isActive ? plan.level : 0;
}

export async function can(req: PayloadRequest, minLevel: number): Promise<boolean> {
  return Number.isSafeInteger(minLevel) && minLevel >= 0 && (await getLevel(req)) >= minLevel;
}

export async function hasCourse(req: PayloadRequest, courseId: number | string): Promise<boolean> {
  if (!entitlementIdentity(req.user) || !req.user) return false;
  const key = `courseEnrollment:${String(courseId)}`;
  const cached = req.context[key] as Promise<boolean> | undefined;
  if (cached) return cached;
  const now = new Date().toISOString();
  const pending = req.payload
    .find({
      collection: 'courseEnrollments',
      overrideAccess: false,
      user: req.user,
      req,
      depth: 0,
      limit: 1,
      where: {
        and: [
          { user: { equals: req.user.id } },
          { course: { equals: courseId } },
          { grantedAt: { less_than_equal: now } },
          { or: [{ expiresAt: { exists: false } }, { expiresAt: { greater_than: now } }] },
        ],
      },
    })
    .then((result) => result.totalDocs > 0);
  req.context[key] = pending;
  return pending;
}

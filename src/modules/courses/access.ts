import { hasRole, isStaff } from '@/access';
import { roles } from '@/modules/schema/constants';

import type { FieldAccess, PayloadRequest } from 'payload';

async function hasCourseEnrollment(
  req: PayloadRequest,
  courseId: number | string,
): Promise<boolean> {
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
          { user: { equals: req.user?.id } },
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

export const readEpisodeBody: FieldAccess = async ({ req, doc, siblingData }) => {
  if (isStaff(req.user) || siblingData?.isFreePreview === true) return true;
  if (!hasRole(req.user, roles) || !req.user || !doc?.id) return false;
  return hasCourseEnrollment(req, doc.id);
};

import { hasRole, isStaff } from '@/access';
import { hasCourse } from '@/modules/entitlements';
import { roles } from '@/modules/schema/constants';

import type { FieldAccess } from 'payload';

export const readEpisodeBody: FieldAccess = async ({ req, doc, siblingData }) => {
  if (isStaff(req.user) || siblingData?.isFreePreview === true) return true;
  if (!hasRole(req.user, roles) || !req.user || !doc?.id) return false;
  return hasCourse(req, doc.id);
};

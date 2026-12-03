import { APIError } from 'payload';

import { isAdmin } from '@/access';
import { getAdminMessages } from '@/i18n/admin';

import type { CollectionBeforeChangeHook } from 'payload';

export const protectVipRole: CollectionBeforeChangeHook = ({ data, originalDoc, req }) => {
  if (
    originalDoc &&
    data.email !== undefined &&
    data.email !== originalDoc.email &&
    req.user &&
    !isAdmin(req.user) &&
    req.context.authInternal !== true
  ) {
    throw new APIError(getAdminMessages(req.i18n.language).schema.invalidProfile, 403);
  }
  const previous: unknown = originalDoc?.roles;
  const next: unknown = data.roles;
  const hadVip = Array.isArray(previous) && previous.includes('vip');
  const hasVip = Array.isArray(next) ? next.includes('vip') : hadVip;
  if (hadVip !== hasVip && req.context.subscriptionEvent !== true) {
    throw new APIError(getAdminMessages(req.i18n.language).schema.invalidProfile, 403);
  }
  return data;
};

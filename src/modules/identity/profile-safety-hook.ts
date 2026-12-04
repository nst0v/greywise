import { APIError } from 'payload';

import { getAdminMessages } from '@/i18n/admin';

import type { User } from '@/payload-types';
import type { CollectionBeforeChangeHook } from 'payload';

export const moderateProfileText: CollectionBeforeChangeHook = async ({
  data,
  originalDoc,
  req,
}) => {
  // Anonymous collection creation is denied; trusted Local API seeds have no acting user.
  if (!req.user) return data;
  const { unsafeProfileText } = await import('@/modules/account/profile-safety');
  if (await unsafeProfileText(req.payload, req, data, originalDoc as User | undefined))
    throw new APIError(getAdminMessages(req.i18n.language).schema.invalidProfile, 400);
  return data;
};

import { APIError } from 'payload';

import { getAdminMessages } from '@/i18n/admin';

import { criteriaSchema } from './schemas';

import type { CollectionBeforeValidateHook } from 'payload';

export const validateBadgeCriteria: CollectionBeforeValidateHook = ({ data, req, operation }) => {
  if (data?.criteria === undefined && operation === 'update') return data;
  if (data?.criteria == null) return { ...data, criteria: { type: 'manual' } };
  const parsed = criteriaSchema.safeParse(data.criteria);
  if (!parsed.success) throw new APIError(getAdminMessages(req.i18n.language).schema.invalid, 400);
  return { ...data, criteria: parsed.data };
};

import { contentRead, isStaff } from '@/access';

import type { Access } from 'payload';

export const readPlans: Access = ({ req }) => isStaff(req.user) || { isActive: { equals: true } };

export const readProducts: Access = async (args) => {
  const published = await contentRead(args);
  if (typeof published === 'boolean') return published;
  return { and: [published, { isActive: { equals: true } }] };
};

import { contentRead } from '@/access';

import type { Access, Where } from 'payload';

export const readAlbums: Access = async (args) => {
  const published = await contentRead(args);
  if (typeof published === 'boolean') return published;
  const where: Where = { and: [published, { isPublished: { equals: true } }] };
  return where;
};

import 'server-only';

import { cache } from 'react';

import { getPayloadClient } from '@/lib/payload';

// The banner, chat and footer must agree on the same demo dataset. Only an
// existence check is needed, and the result lives for this server render.
export const isDemoSite = cache(async () => {
  const payload = await getPayloadClient();
  const result = await payload.count({
    collection: 'users',
    overrideAccess: true,
    where: { demo: { equals: true } },
  });
  return result.totalDocs > 0;
});

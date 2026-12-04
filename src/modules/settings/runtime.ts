import 'server-only';

import { cache } from 'react';

import { getPayloadClient } from '@/lib/payload';

import { resolveSitePolicy } from './policy';

export const getSitePolicy = cache(async () => {
  const payload = await getPayloadClient();
  const settings = await payload.findGlobal({
    slug: 'site-settings',
    overrideAccess: false,
    depth: 0,
    select: { featureOverrides: true, maintenanceMode: true },
  });
  return resolveSitePolicy(settings);
});

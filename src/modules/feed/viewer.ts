import 'server-only';

import { getPayloadClient } from '@/lib/payload';

import { preferredHomeRoutes } from './preferences';

export async function getPreferredHomeRoutes(headers: Headers) {
  if (!headers.get('cookie')?.includes('payload-token=') && !headers.has('authorization'))
    return [];
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers });
  return preferredHomeRoutes(user?.interests ?? []);
}

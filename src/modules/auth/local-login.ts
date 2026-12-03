import 'server-only';

import { createLocalReq, loginOperation } from 'payload';

import { AuthError } from './errors';

import type { Payload, PayloadRequest } from 'payload';

export async function authenticatePassword(
  payload: Payload,
  data: { email: string; password: string },
  headers: Headers,
  request?: PayloadRequest,
) {
  const collection = payload.collections.users;
  if (!collection) throw new AuthError('unavailable', 503);
  const req = request ?? (await createLocalReq({ req: { headers } }, payload));
  // Payload 3.94.2 writes its entire auth snapshot when adding sessions; issue ours under a lock.
  const result = await loginOperation<'users'>({
    collection: {
      ...collection,
      config: { ...collection.config, auth: { ...collection.config.auth, useSessions: false } },
    },
    data,
    depth: 0,
    overrideAccess: false,
    req,
  });
  if (!result.user) throw new AuthError('credentials', 401);
  return result.user;
}

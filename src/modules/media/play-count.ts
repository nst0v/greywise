import 'server-only';

import { createHash } from 'node:crypto';

import { createLocalReq } from 'payload';
import { z } from 'zod';

import { changeCounter } from '@/lib/db/counters';
import { env } from '@/lib/env';
import { emitDomainEvent, onDomainEvent } from '@/lib/events';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { getReadyRedis } from '@/lib/redis';
import { getContentViewer } from '@/modules/access/viewer';
import { getRateLimitKey } from '@/modules/security/rate-limit';
import { readBoundedBody, RequestBodyError } from '@/modules/security/request-body';

import { authorizeMedia, MediaAccessError } from './authorize';
import { isMediaEnabled, mediaIdSchema } from './policy';

const inputSchema = z.object({ phase: z.enum(['start', 'tick']), sessionId: z.uuid() }).strict();
const listenWindow = `
local previous = redis.call('GET', KEYS[1])
if ARGV[1] == 'start' then
  if not previous then redis.call('SET', KEYS[1], ARGV[2], 'EX', 7200) end
  return 1
end
if not previous or tonumber(ARGV[2]) - tonumber(previous) < 30000 then return 0 end
if not redis.call('SET', KEYS[2], ARGV[2], 'NX', 'PX', 30000) then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'EX', 7200)
return 1
`;
let registered = false;
function registerListeningCounter() {
  if (registered) return;
  registered = true;
  onDomainEvent(async (event) => {
    if (
      event.type === 'media.listened' &&
      event.collection === 'tracks' &&
      typeof event.id === 'number'
    )
      await changeCounter(event.req, 'tracks', event.id, 'playCount', 1);
  });
}
const result = (status: number, extra: Record<string, string> = {}) =>
  new Response(null, { status, headers: { 'cache-control': 'private, no-store', ...extra } });
export async function recordTrackListening(request: Request, rawId: string): Promise<Response> {
  if (!isMediaEnabled('audio')) return result(404);
  const id = mediaIdSchema.safeParse(rawId);
  if (!id.success) return result(404);
  if (request.headers.get('origin') !== new URL(env.NEXT_PUBLIC_SITE_URL).origin)
    return result(403);
  try {
    const rateLimit = await checkWriteRateLimit(request.headers);
    if (!rateLimit.allowed)
      return result(429, { 'retry-after': String(rateLimit.retryAfterSeconds) });
    const bytes = await readBoundedBody(request, 2048);
    const parsed = inputSchema.safeParse(JSON.parse(new TextDecoder().decode(bytes)));
    if (!parsed.success) return result(400);
    const viewer = await getContentViewer(request.headers);
    await authorizeMedia(viewer, 'audio', id.data);
    const identity = viewer.user
      ? `user:${viewer.user.id}`
      : getRateLimitKey(request.headers, env.TRUST_PROXY_HEADERS);
    const listener = createHash('sha256').update(identity).digest('hex');
    const redis = await getReadyRedis();
    const accepted: unknown = await redis.eval(
      listenWindow,
      2,
      `listen:session:${listener}:${id.data}:${parsed.data.sessionId}`,
      `listen:window:${listener}:${id.data}`,
      parsed.data.phase,
      Date.now(),
    );
    if (accepted !== 1) return result(429, { 'retry-after': '2' });
    if (parsed.data.phase === 'start') return result(204);
    registerListeningCounter();
    const { payload, user } = viewer;
    const transactionID = await payload.db.beginTransaction();
    if (transactionID === null) return result(503);
    try {
      const req = await createLocalReq(
        { user: user ?? undefined, req: { transactionID, headers: request.headers } },
        payload,
      );
      await emitDomainEvent({
        type: 'media.listened',
        collection: 'tracks',
        id: id.data,
        operation: 'update',
        doc: { id: id.data, listeningSeconds: 30 },
        req,
      });
      await payload.db.commitTransaction(transactionID);
    } catch (error) {
      await payload.db.rollbackTransaction(transactionID);
      throw error;
    }
    return result(204);
  } catch (error) {
    if (error instanceof MediaAccessError) return result(error.status);
    if (error instanceof SyntaxError || error instanceof z.ZodError) return result(400);
    if (error instanceof RequestBodyError) return result(error.status);
    return result(503, { 'retry-after': '5' });
  }
}

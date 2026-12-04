import 'server-only';

import { createHash } from 'node:crypto';

import { getPayloadClient } from '@/lib/payload';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { getReadyRedis } from '@/lib/redis';
import { assertSameOrigin, readAuthJson } from '@/modules/auth/http';
import { getSitePolicy } from '@/modules/settings/runtime';

import { adLeadSchema } from './schema';
import { validLeadToken } from './spam';

const contactLimit = `local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],3600) end; return n`;
export async function submitAdLead(request: Request) {
  try {
    assertSameOrigin(request.headers);
    const policy = await getSitePolicy();
    if (!policy.features.adsPage || policy.maintenanceMode)
      return Response.json({ ok: false }, { status: 404 });
    if (!(await checkWriteRateLimit(request.headers)).allowed)
      return Response.json({ ok: false }, { status: 429 });
    const parsed = adLeadSchema.safeParse(await readAuthJson(request));
    if (!parsed.success || !validLeadToken(parsed.data.token))
      return Response.json({ ok: false }, { status: 400 });
    const data = parsed.data;
    const redis = await getReadyRedis();
    const key = createHash('sha256').update(data.email).digest('hex');
    const attempts: unknown = await redis.eval(contactLimit, 1, `advertising:contact:${key}`);
    if (typeof attempts !== 'number' || attempts > 3)
      return Response.json({ ok: false }, { status: 429 });
    const payload = await getPayloadClient();
    await payload.create({
      collection: 'adRequests',
      overrideAccess: true,
      depth: 0,
      data: {
        company: data.company,
        contactName: data.contactName,
        email: data.email,
        message: data.message,
        locale: data.locale,
        status: 'new',
      },
    });
    return Response.json({ ok: true }, { status: 201, headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    const status =
      error instanceof Error && typeof Reflect.get(error, 'status') === 'number'
        ? Number(Reflect.get(error, 'status'))
        : 503;
    return Response.json({ ok: false }, { status, headers: { 'cache-control': 'no-store' } });
  }
}

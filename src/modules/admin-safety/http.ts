import 'server-only';

import { z } from 'zod';

import { getPayloadClient } from '@/lib/payload';
import { AuthError } from '@/modules/auth/errors';
import { assertSameOrigin, readAuthJson } from '@/modules/auth/http';
import { checkAuthRateLimit } from '@/modules/auth/rate-limit';

import { beginImpersonation, endImpersonation } from './impersonation';
import { completeSecondFactor } from './second-factor';

const schemas = {
  verify: z.object({ code: z.string().regex(/^(?:\d{6}|[a-fA-F0-9]{20})$/u) }).strict(),
  impersonate: z
    .object({ targetId: z.number().int().positive(), reason: z.string().trim().min(5).max(500) })
    .strict(),
  restore: z.object({}).strict(),
};
export async function handleAdminSecurityPost(request: Request, action: string) {
  try {
    assertSameOrigin(request.headers);
    await checkAuthRateLimit(request.headers);
    const name = z.enum(['verify', 'impersonate', 'restore']).safeParse(action);
    if (!name.success) throw new AuthError('validation', 404);
    const input = schemas[name.data].safeParse(await readAuthJson(request));
    if (!input.success) throw new AuthError('validation');
    const payload = await getPayloadClient();
    const result =
      name.data === 'verify'
        ? await completeSecondFactor(
            payload,
            request.headers,
            schemas.verify.parse(input.data).code,
          )
        : name.data === 'impersonate'
          ? await beginImpersonation(
              request.headers,
              schemas.impersonate.parse(input.data).targetId,
              schemas.impersonate.parse(input.data).reason,
            )
          : await endImpersonation(request.headers);
    const response = Response.json(result.body, { headers: { 'cache-control': 'no-store' } });
    response.headers.append('set-cookie', result.cookie);
    for (const cookie of result.extraCookies) response.headers.append('set-cookie', cookie);
    return response;
  } catch (error) {
    const known = error instanceof AuthError ? error : new AuthError('unavailable', 503);
    return Response.json(
      { ok: false, error: known.code },
      { status: known.status, headers: { 'cache-control': 'no-store' } },
    );
  }
}

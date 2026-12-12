import 'server-only';

import { z } from 'zod';

import { locales } from '@/i18n/config';
import { env } from '@/lib/env';
import { readBoundedBody, RequestBodyError } from '@/modules/security/request-body';

import { setLocalePreference } from './locale-actions';
import { validLocaleOrigin } from './locale-origin';

const input = z.object({ locale: z.enum(locales) }).strict();

export async function handleLocaleRequest(request: Request) {
  const reply = (status: number) =>
    new Response(null, { status, headers: { 'Cache-Control': 'private, no-store' } });
  if (!validLocaleOrigin(request.headers, env.NEXT_PUBLIC_SITE_URL)) return reply(403);
  if (request.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json')
    return reply(415);
  try {
    const body = await readBoundedBody(request, 128);
    const parsed = input.safeParse(JSON.parse(new TextDecoder().decode(body)));
    if (!parsed.success) return reply(400);
    const result = await setLocalePreference(parsed.data.locale);
    if (result.ok) return reply(204);
    return reply({ validation: 400, rateLimit: 429, unavailable: 503 }[result.error]);
  } catch (error) {
    if (error instanceof RequestBodyError) return reply(error.status);
    return reply(error instanceof SyntaxError ? 400 : 503);
  }
}

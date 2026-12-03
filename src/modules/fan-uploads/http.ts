import 'server-only';

import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { logger } from '@/lib/logger';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { AuthError } from '@/modules/auth/errors';
import { assertSameOrigin, readAuthJson } from '@/modules/auth/http';
import { listContests, voteContest } from '@/modules/fan-creations/contests';
import { listFanCities, cityUpcomingEvents } from '@/modules/fan-creations/map';

import { fanInteractionNames, runFanInteraction } from './interactions';
import { runMultipart } from './multipart';
import { runFanRead } from './read';
import { deleteFanUpload, moderateFanUpload, submitFanUpload } from './service';

export const fanNoStore = {
  'cache-control': 'private, no-store',
  vary: 'Cookie, Authorization',
  'x-content-type-options': 'nosniff',
};
export function fanError(error: unknown) {
  const status =
    error instanceof AuthError
      ? error.status
      : typeof error === 'object' && error && typeof Reflect.get(error, 'status') === 'number'
        ? Number(Reflect.get(error, 'status'))
        : 503;
  if (status >= 500) logger.error({ err: error }, 'Fan upload request failed');
  return Response.json(
    {
      error:
        error instanceof AuthError
          ? error.code
          : status === 404
            ? 'missing'
            : status === 400
              ? 'validation'
              : 'unavailable',
    },
    { status, headers: fanNoStore },
  );
}
export async function handleFanGet(request: Request, action: string) {
  try {
    if (!isEnabled('fanUploads')) throw new AuthError('forbidden', 404);
    const input = Object.fromEntries(new URL(request.url).searchParams);
    if (['map', 'contests', 'cityEvents'].includes(action)) {
      const parsed = z
        .object({
          locale: z.enum(['ru', 'uk']).default('ru'),
          city: z.string().max(120).optional(),
          page: z.coerce.number().int().min(1).max(1000).default(1),
        })
        .safeParse(input);
      if (!parsed.success) throw new AuthError('validation', 400);
      const data = parsed.data;
      return Response.json(
        action === 'map'
          ? { items: await listFanCities(data.locale, request.headers) }
          : action === 'cityEvents'
            ? { items: await cityUpcomingEvents(data.city ?? '', data.locale) }
            : await listContests(data.locale, request.headers, data.page),
        { headers: fanNoStore },
      );
    }
    return Response.json(await runFanRead(action, input, request.headers), { headers: fanNoStore });
  } catch (error) {
    return fanError(error);
  }
}
export async function handleFanPost(request: Request, action: string) {
  try {
    if (!isEnabled('fanUploads')) throw new AuthError('forbidden', 404);
    assertSameOrigin(request.headers);
    const rate = await checkWriteRateLimit(request.headers);
    if (!rate.allowed)
      return Response.json(
        { error: 'rateLimit' },
        { status: 429, headers: { ...fanNoStore, 'retry-after': String(rate.retryAfterSeconds) } },
      );
    const input = await readAuthJson(request);
    const result = ['initiate', 'part', 'resume', 'complete'].includes(action)
      ? await runMultipart(action, input, request.headers)
      : action === 'submit'
        ? await submitFanUpload(input, request.headers)
        : action === 'delete'
          ? await deleteFanUpload(input, request.headers)
          : action === 'moderate'
            ? await moderateFanUpload(input, request.headers)
            : action === 'vote'
              ? await voteContest(input, request.headers)
              : fanInteractionNames.some((name) => name === action)
                ? await runFanInteraction(action, input, request.headers)
                : undefined;
    if (!result) throw new AuthError('forbidden', 404);
    return Response.json(result, { headers: fanNoStore });
  } catch (error) {
    return fanError(error);
  }
}

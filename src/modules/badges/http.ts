import 'server-only';

import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { logger } from '@/lib/logger';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { AuthError } from '@/modules/auth/errors';
import { assertSameOrigin } from '@/modules/auth/http';
import { readBoundedBody, RequestBodyError } from '@/modules/security/request-body';

import { acknowledgeBadge, pinBadges, recordDailyVisit, saveLeaderboardPrivacy } from './actions';
import { getAdminLeaderboard, getBadgeAdminOptions, manualBadgeAward } from './admin';
import { getBadgeCatalog, getBadgeState, getFanHubCounters, getLeaderboard } from './read';
import { importTicketCodes, verifyTicketCode } from './tickets';

const noStore = { 'cache-control': 'private, no-store', vary: 'Cookie, Authorization' };
function badgeError(error: unknown) {
  const status =
    error instanceof AuthError || error instanceof RequestBodyError
      ? error.status
      : error && typeof error === 'object' && typeof Reflect.get(error, 'status') === 'number'
        ? Number(Reflect.get(error, 'status'))
        : 503;
  if (status >= 500) logger.error({ err: error }, 'Badge request failed');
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
    { status, headers: noStore },
  );
}

export async function handleBadgeGet(request: Request, action: string) {
  try {
    if (!isEnabled('fans')) throw new AuthError('forbidden', 404);
    const params = new URL(request.url).searchParams;
    const locale = z.enum(['ru', 'uk']).safeParse(params.get('locale') ?? 'ru');
    if (!locale.success) throw new AuthError('validation', 400);
    const data =
      action === 'admin-options'
        ? await getBadgeAdminOptions(request.headers, Object.fromEntries(params))
        : action === 'state'
          ? await getBadgeState(request.headers, locale.data)
          : action === 'catalog'
            ? await getBadgeCatalog(locale.data, request.headers)
            : action === 'counters'
              ? await getFanHubCounters()
              : action === 'admin-leaderboard'
                ? await getAdminLeaderboard(request.headers, {
                    period: params.get('period') ?? 'weekly',
                  })
                : action === 'leaderboard'
                  ? await getLeaderboard(
                      locale.data,
                      params.get('period') === 'allTime' ? 'allTime' : 'weekly',
                    )
                  : undefined;
    if (data === undefined) throw new AuthError('forbidden', 404);
    return Response.json(data, { headers: noStore });
  } catch (error) {
    return badgeError(error);
  }
}

export async function handleBadgePost(request: Request, action: string) {
  try {
    if (!isEnabled('fans')) throw new AuthError('forbidden', 404);
    assertSameOrigin(request.headers);
    const rate = await checkWriteRateLimit(request.headers);
    if (!rate.allowed)
      return Response.json(
        { error: 'rateLimit' },
        {
          status: 429,
          headers: { ...noStore, 'retry-after': String(rate.retryAfterSeconds) },
        },
      );
    let input: unknown;
    try {
      input = JSON.parse(
        new TextDecoder().decode(
          await readBoundedBody(request, action === 'ticket-import' ? 1_048_576 : 16_384),
        ),
      );
    } catch (error) {
      if (error instanceof RequestBodyError) throw error;
      throw new AuthError('validation', 400);
    }
    const result =
      action === 'ack'
        ? await acknowledgeBadge(request.headers, input)
        : action === 'pins'
          ? await pinBadges(request.headers, input)
          : action === 'privacy'
            ? await saveLeaderboardPrivacy(request.headers, input)
            : action === 'visit'
              ? await recordDailyVisit(request.headers, input)
              : action === 'ticket'
                ? await verifyTicketCode(request.headers, input)
                : action === 'ticket-import'
                  ? await importTicketCodes(request.headers, input)
                  : action === 'manual'
                    ? await manualBadgeAward(request.headers, input)
                    : undefined;
    if (result === undefined) throw new AuthError('forbidden', 404);
    return Response.json(result, { headers: noStore });
  } catch (error) {
    return badgeError(error);
  }
}

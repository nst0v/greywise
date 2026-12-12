import 'server-only';

import { z } from 'zod';

import { checkWriteRateLimit } from '@/lib/rate-limit';
import { AuthError } from '@/modules/auth/errors';
import { assertSameOrigin, readAuthJson } from '@/modules/auth/http';
import { forumError, forumNoStore } from '@/modules/forum/http';
import { forumTransaction } from '@/modules/forum/transaction';

import { reviewAppeal, submitAppeal } from './appeals';
import { safetyContext, safetyMine, safetyQueue, safetyTemplates } from './read';
import { createSafetyReport, reportLink } from './report';
import { resolveSafety } from './resolve';
import {
  appealSchema,
  parseSafety,
  reportSchema,
  resolveSchema,
  reviewAppealSchema,
  safetyLocale,
} from './schemas';
import { submitTokenAppeal } from './token-appeal';

export async function handleSafetyGet(request: Request, action: string) {
  try {
    const params = Object.fromEntries(new URL(request.url).searchParams);
    const result =
      action === 'queue'
        ? await safetyQueue(request.headers, params)
        : action === 'context'
          ? await safetyContext(request.headers, params)
          : action === 'templates'
            ? await safetyTemplates(request.headers, parseSafety(safetyLocale, params.locale))
            : action === 'mine'
              ? await safetyMine(request.headers, params)
              : undefined;
    if (result === undefined) throw new AuthError('forbidden', 404);
    return Response.json(result, { headers: forumNoStore });
  } catch (error) {
    return forumError(error);
  }
}
export async function handleSafetyPost(request: Request, action: string) {
  try {
    assertSameOrigin(request.headers);
    const limit = await checkWriteRateLimit(request.headers);
    if (!limit.allowed)
      return Response.json(
        { error: 'rateLimit' },
        {
          status: 429,
          headers: { ...forumNoStore, 'retry-after': String(limit.retryAfterSeconds) },
        },
      );
    const input = await readAuthJson(request);
    if (action === 'appeal-token')
      return Response.json(await submitTokenAppeal(input, request.headers), {
        headers: forumNoStore,
      });
    const result = await forumTransaction(request.headers, async (context) => {
      switch (action) {
        case 'report':
          return createSafetyReport(context, parseSafety(reportSchema, input));
        case 'report-link':
          return reportLink(
            context,
            parseSafety(
              reportSchema
                .omit({ collection: true, id: true })
                .extend({ url: z.string().min(1).max(2048) }),
              input,
            ),
          );
        case 'resolve':
          return resolveSafety(context, parseSafety(resolveSchema, input));
        case 'appeal':
          return submitAppeal(context, parseSafety(appealSchema, input));
        case 'review-appeal':
          return reviewAppeal(context, parseSafety(reviewAppealSchema, input));
        default:
          throw new AuthError('forbidden', 404);
      }
    });
    if (action === 'resolve' || action === 'review-appeal') {
      const { signalChatChange } = await import('@/modules/chat/signals');
      await signalChatChange();
    }
    return Response.json(result, { headers: forumNoStore });
  } catch (error) {
    return forumError(error);
  }
}

import 'server-only';

import { isEnabled } from '@/config/features';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { AuthError } from '@/modules/auth/errors';
import { assertSameOrigin, readAuthJson } from '@/modules/auth/http';
import { forumError, forumNoStore } from '@/modules/forum/http';

import { mutateQuestion, questionAction, QuestionLimit } from './mutations';
import { readSchema } from './policy';
import { questionPage, questionReader } from './read';

export async function handleQuestions(request: Request, action: string) {
  try {
    if (!isEnabled('questions')) throw new AuthError('forbidden', 404);
    if (request.method === 'GET') {
      if (action !== 'list') throw new AuthError('forbidden', 404);
      const query = readSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
      if (!query.success) throw new AuthError('validation', 400);
      return Response.json(await questionPage(await questionReader(request.headers), query.data), {
        headers: forumNoStore,
      });
    }
    const name = questionAction.safeParse(action);
    if (!name.success) throw new AuthError('forbidden', 404);
    assertSameOrigin(request.headers);
    const rate = await checkWriteRateLimit(request.headers);
    if (!rate.allowed)
      return Response.json(
        { error: 'rateLimit' },
        {
          status: 429,
          headers: { ...forumNoStore, 'retry-after': String(rate.retryAfterSeconds) },
        },
      );
    const result = await mutateQuestion(
      name.data,
      await readAuthJson(request, 48000),
      request.headers,
    );
    return Response.json(result, { headers: forumNoStore });
  } catch (error) {
    if (error instanceof QuestionLimit)
      return Response.json(
        { error: error.code, next: error.next },
        {
          status: 429,
          headers: {
            ...forumNoStore,
            'retry-after': String(
              Math.max(1, Math.ceil((Date.parse(error.next) - Date.now()) / 1000)),
            ),
          },
        },
      );
    return forumError(error);
  }
}

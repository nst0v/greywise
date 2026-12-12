import 'server-only';

import { isEnabled } from '@/config/features';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { AuthError } from '@/modules/auth/errors';
import { assertSameOrigin, readAuthJson } from '@/modules/auth/http';
import { forumError, forumNoStore } from '@/modules/forum/http';
import { getSitePolicy } from '@/modules/settings/runtime';

import { chatEvents } from './events';
import { setSlowMode } from './limits';
import { chatReadSchema, chatSendSchema, chatSlowSchema, chatUnreadSchema } from './model';
import { readChat, unreadChat } from './read';
import { sendChatMessage } from './write';

export async function handleChatRequest(
  request: Request,
  action: 'list' | 'send' | 'events' | 'slow',
) {
  try {
    if (!isEnabled('chat')) throw new AuthError('forbidden', 404);
    const policy = await getSitePolicy();
    if (!policy.features.chat || policy.maintenanceMode) throw new AuthError('forbidden', 404);
    const json = (body: unknown) => Response.json(body, { headers: forumNoStore });
    if (action === 'events') return chatEvents(request);
    if (action === 'list') {
      const query = Object.fromEntries(new URL(request.url).searchParams);
      if ('unread' in query) {
        const input = chatUnreadSchema.safeParse(query);
        if (!input.success) throw new AuthError('validation', 400);
        return json(await unreadChat(request.headers, input.data.unread));
      }
      const result = chatReadSchema.safeParse(query);
      if (!result.success) throw new AuthError('validation', 400);
      return json(await readChat(request.headers, result.data.before));
    }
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
    const input = await readAuthJson(request, 4096);
    if (action === 'slow') {
      const result = chatSlowSchema.safeParse(input);
      if (!result.success) throw new AuthError('validation', 400);
      return json(await setSlowMode(result.data.active, request.headers));
    }
    const result = chatSendSchema.safeParse(input);
    if (!result.success) throw new AuthError('validation', 400);
    return json(await sendChatMessage(result.data, request.headers));
  } catch (error) {
    return forumError(error);
  }
}

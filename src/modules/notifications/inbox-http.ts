import 'server-only';

import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { AuthError, requireRole, requireUser } from '@/modules/auth/guards';
import { assertSameOrigin, readAuthJson } from '@/modules/auth/http';

import { previewAnnouncement, scheduleAnnouncement } from './announcements';
import { getNotificationInbox, markNotificationsRead } from './inbox';
import { getNotificationPreferences, saveNotificationPreferences } from './preferences';
import { createTelegramNotificationLink } from './telegram';

const headers = { 'cache-control': 'private, no-store' };
function errorResponse(error: unknown) {
  const status =
    error instanceof AuthError ? error.status : error instanceof z.ZodError ? 400 : 503;
  return Response.json(
    {
      ok: false,
      error:
        error instanceof AuthError ? error.code : status === 400 ? 'validation' : 'unavailable',
    },
    { status, headers },
  );
}
export async function notificationGet(request: Request, action: string) {
  try {
    if (!isEnabled('account'))
      return Response.json({ ok: false, error: 'missing' }, { status: 404, headers });
    const { payload, user, req } = await requireUser(request.headers);
    if (action === 'inbox')
      return Response.json(
        await getNotificationInbox(
          payload,
          user,
          new URL(request.url).searchParams.get('cursor') ?? undefined,
        ),
        { headers },
      );
    if (action === 'preferences')
      return Response.json(
        { ok: true, ...(await getNotificationPreferences(payload, user)) },
        { headers },
      );
    if (action === 'unread') {
      const unread = await payload.count({
        collection: 'notifications',
        req,
        overrideAccess: false,
        where: {
          user: { equals: user.id },
          readAt: { exists: false },
          inAppVisible: { not_equals: false },
        },
      });
      return Response.json({ ok: true, unread: unread.totalDocs }, { headers });
    }
    return Response.json({ ok: false, error: 'missing' }, { status: 404, headers });
  } catch (error) {
    return errorResponse(error);
  }
}
export async function notificationPost(request: Request, action: string) {
  try {
    if (!isEnabled('account'))
      return Response.json({ ok: false, error: 'missing' }, { status: 404, headers });
    assertSameOrigin(request.headers);
    const limit = await checkWriteRateLimit(request.headers);
    if (!limit.allowed)
      return Response.json(
        { ok: false, error: 'rateLimit' },
        { status: 429, headers: { ...headers, 'retry-after': String(limit.retryAfterSeconds) } },
      );
    const input = await readAuthJson(request, action.startsWith('announcement-') ? 32768 : 16384);
    if (action === 'announcement-preview' || action === 'announcement-schedule') {
      const { payload, user } = await requireRole(request.headers, ['admin', 'artist']);
      return Response.json(
        action === 'announcement-preview'
          ? previewAnnouncement(input)
          : await scheduleAnnouncement(payload, user, input),
        { headers },
      );
    }
    const { payload, user } = await requireUser(request.headers);
    if (action === 'read') {
      z.object({}).strict().parse(input);
      return Response.json(await markNotificationsRead(payload, user), { headers });
    }
    if (action === 'preferences')
      return Response.json(await saveNotificationPreferences(payload, user, input), { headers });
    if (action === 'telegram-link') {
      z.object({}).strict().parse(input);
      return Response.json(
        { ok: true, ...(await createTelegramNotificationLink(payload, user)) },
        { headers },
      );
    }
    return Response.json({ ok: false, error: 'missing' }, { status: 404, headers });
  } catch (error) {
    return errorResponse(error);
  }
}

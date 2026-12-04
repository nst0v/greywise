import 'server-only';

import { GetObjectCommand } from '@aws-sdk/client-s3';
import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { getStorage } from '@/lib/s3';
import { AuthError, requireUser } from '@/modules/auth/guards';
import { expiredSessionCookie, logoutOtherSessions } from '@/modules/auth/sessions';
import { readBoundedBody, RequestBodyError } from '@/modules/security/request-body';

import { verifyExportLink } from './export-token';
import { checkNickname, getAccountSettings } from './profile';
import { acceptRules, safetyState, setSafetyPreference } from './safety';
import { emptyActionSchema } from './schemas';
import {
  AccountError,
  disconnectProvider,
  finishOnboarding,
  requestDeletion,
  requestExport,
  saveAvatar,
  updateProfile,
} from './service';

const response = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'cache-control': 'private, no-store', ...extra } });
function errorResponse(error: unknown) {
  if (error instanceof AccountError || error instanceof AuthError)
    return response({ ok: false, error: error.code }, error.status);
  return response({ ok: false, error: 'unavailable' }, 503);
}

export async function handleAccountGet(request: Request, action: string): Promise<Response> {
  try {
    const url = new URL(request.url);
    if (action === 'safety') return response(await safetyState(request.headers));
    if (action === 'nickname') {
      const limit = await checkWriteRateLimit(request.headers);
      if (!limit.allowed)
        return response({ ok: false, error: 'rateLimit' }, 429, {
          'retry-after': String(limit.retryAfterSeconds),
        });
      const value = z.string().max(64).parse(url.searchParams.get('value'));
      return response({ ok: true, ...(await checkNickname(value, request.headers)) });
    }
    if (action === 'settings' || action === 'sessions')
      return response({ ok: true, ...(await getAccountSettings(request.headers)) });
    if (action === 'export-download') {
      const signed = verifyExportLink(url.searchParams.get('token') ?? '', env.PAYLOAD_SECRET);
      if (!signed) return response({ ok: false, error: 'expired' }, 403);
      const payload = await getPayloadClient();
      const user = await payload.findByID({
        collection: 'users',
        id: signed.userId,
        overrideAccess: true,
        depth: 0,
        select: { anonymizedAt: true, deletedAt: true },
      });
      if (user.anonymizedAt) return response({ ok: false, error: 'expired' }, 403);
      const file = await getStorage().send(
        new GetObjectCommand({ Bucket: env.S3_BUCKET_PRIVATE, Key: signed.key }),
        { requestTimeout: 120_000 },
      );
      if (!file.Body) return response({ ok: false, error: 'not_found' }, 404);
      return new Response(file.Body.transformToWebStream(), {
        headers: {
          'content-type': 'application/zip',
          'content-disposition': 'attachment; filename="greywiese-account.zip"',
          'cache-control': 'private, no-store',
          'x-content-type-options': 'nosniff',
        },
      });
    }
    return response({ ok: false, error: 'not_found' }, 404);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function handleAccountPost(request: Request, action: string): Promise<Response> {
  try {
    if (request.headers.get('origin') !== new URL(env.NEXT_PUBLIC_SITE_URL).origin)
      return response({ ok: false, error: 'forbidden' }, 403);
    const limit = await checkWriteRateLimit(request.headers);
    if (!limit.allowed)
      return response({ ok: false, error: 'rateLimit' }, 429, {
        'retry-after': String(limit.retryAfterSeconds),
      });
    if (action === 'avatar') {
      const length = Number(request.headers.get('content-length'));
      if (length > 2 * 1024 * 1024 + 64 * 1024)
        return response({ ok: false, error: 'invalid_avatar' }, 413);
      await requireUser(request.headers);
      const body = await readBoundedBody(request, 2 * 1024 * 1024 + 64 * 1024);
      const form = await new Request(request.url, {
        method: 'POST',
        headers: request.headers,
        body: Buffer.from(body),
      }).formData();
      const file = form.get('file');
      if (!(file instanceof File)) return response({ ok: false, error: 'invalid_avatar' }, 400);
      const crop = Object.fromEntries(
        ['cropX', 'cropY', 'cropSize'].flatMap((key) =>
          form.has(key) ? [[key, form.get(key)]] : [],
        ),
      );
      return response(await saveAvatar(request.headers, file, crop));
    }
    if (Number(request.headers.get('content-length')) > 16_384)
      return response({ ok: false, error: 'invalid_input' }, 413);
    const body = await readBoundedBody(request, 16_384);
    const input: unknown = JSON.parse(new TextDecoder().decode(body));
    switch (action) {
      case 'accept-rules':
        return response(await acceptRules(request.headers, input));
      case 'block':
      case 'mute-thread':
        return response(await setSafetyPreference(request.headers, input, action));
      case 'onboarding':
        return response(await finishOnboarding(request.headers, input));
      case 'profile':
        return response(await updateProfile(request.headers, input));
      case 'disconnect':
        return response(await disconnectProvider(request.headers, input));
      case 'delete': {
        emptyActionSchema.parse(input);
        const result = await requestDeletion(request.headers);
        const payload = await getPayloadClient();
        return response(result, 200, { 'set-cookie': expiredSessionCookie(payload) });
      }
      case 'export':
        emptyActionSchema.parse(input);
        return response(await requestExport(request.headers), 202);
      case 'logout-others': {
        emptyActionSchema.parse(input);
        const { payload, user } = await requireUser(request.headers);
        const { cookie } = await logoutOtherSessions(payload, user, request.headers);
        return response({ ok: true }, 200, { 'set-cookie': cookie });
      }
      default:
        return response({ ok: false, error: 'not_found' }, 404);
    }
  } catch (error) {
    if (error instanceof RequestBodyError)
      return response({ ok: false, error: 'invalid_input' }, error.status);
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      return response({ ok: false, error: 'invalid_input' }, 400);
    return errorResponse(error);
  }
}

import 'server-only';

import { GetObjectCommand } from '@aws-sdk/client-s3';

import { env } from '@/lib/env';
import { getStorage } from '@/lib/s3';
import { AuthError } from '@/modules/auth/errors';
import { safeRange } from '@/modules/media/policy';
import { relationId } from '@/modules/public-content/sanitize';
import { samePreviewOrigin } from '@/modules/security/preview-origin';

import { fanError, fanNoStore } from './http';
import { getFanContext, readFanUpload } from './read';
import { fanBucket } from './storage';
import { mediaVariants, validFanMediaUrl } from './token';

export async function deliverFanMedia(request: Request, rawId: string) {
  try {
    if (!/^[1-9]\d{0,9}$/u.test(rawId)) throw new AuthError('forbidden', 404);
    const id = Number(rawId);
    const url = new URL(request.url);
    const variant = url.searchParams.get('variant') ?? '';
    if (!mediaVariants.some((value) => value === variant) || !validFanMediaUrl(id, variant, url))
      throw new AuthError('forbidden', 404);

    if (request.headers.get('sec-fetch-site') === 'cross-site')
      throw new AuthError('forbidden', 403);
    const referer = request.headers.get('referer');
    if (referer) {
      const source = new URL(referer);
      const site = new URL(env.NEXT_PUBLIC_SITE_URL);
      const preview =
        request.headers.get('sec-fetch-site') === 'same-origin' &&
        site.origin === url.origin &&
        samePreviewOrigin(source, request.headers.get('host'), site);
      if (source.origin !== url.origin && !preview) throw new AuthError('forbidden', 403);
    }
    const range = safeRange(request.headers.get('range'));
    if (range === false) return new Response(null, { status: 416, headers: fanNoStore });
    const { payload, req } = await getFanContext(request.headers);
    const allowed = await readFanUpload(payload, req, id);
    if (
      allowed.processingStatus !== 'ready' ||
      (variant === 'original' && relationId(allowed.author) !== req.user?.id)
    )
      throw new AuthError('forbidden', 404);
    const upload = await payload.findByID({
      collection: 'fanUploads',
      id,
      req,
      overrideAccess: true,
      depth: 0,
    });
    const variants =
      upload.variants && typeof upload.variants === 'object' && !Array.isArray(upload.variants)
        ? upload.variants
        : {};
    const key =
      variant === 'original'
        ? upload.originalKey
        : variant === 'poster'
          ? upload.posterKey
          : variant === 'video'
            ? upload.processedKey
            : Reflect.get(variants, variant);

    if (typeof key !== 'string' || !key.startsWith('fans/processed/'))
      throw new AuthError('forbidden', 404);
    const object = await getStorage().send(
      new GetObjectCommand({ Bucket: fanBucket(), Key: key, ...(range ? { Range: range } : {}) }),
      { requestTimeout: 30000 },
    );
    if (!object.Body) throw new AuthError('forbidden', 404);
    const headers = new Headers({
      ...fanNoStore,
      'content-type':
        variant === 'video' || (variant === 'original' && upload.kind === 'video')
          ? 'video/mp4'
          : variant.endsWith('avif')
            ? 'image/avif'
            : 'image/webp',
      'content-disposition':
        variant === 'original'
          ? `attachment; filename="greywiese-${id}.${upload.kind === 'video' ? 'mp4' : 'webp'}"`
          : 'inline',
      'accept-ranges': 'bytes',
    });
    if (object.ContentLength !== undefined)
      headers.set('content-length', String(object.ContentLength));
    if (object.ContentRange) headers.set('content-range', object.ContentRange);
    return new Response(object.Body.transformToWebStream(), {
      status: object.ContentRange ? 206 : 200,
      headers,
    });
  } catch (error) {
    return fanError(error);
  }
}

import 'server-only';

import { GetObjectCommand } from '@aws-sdk/client-s3';
import sharp from 'sharp';

import { env } from '@/lib/env';
import { getStorage } from '@/lib/s3';
import { getContentViewer } from '@/modules/access/viewer';

import { authorizeMedia, MediaAccessError } from './authorize';
import { isMediaEnabled, mediaIdSchema, safeRange } from './policy';

import type { MediaKind } from './authorize';

const noStore = {
  'cache-control': 'private, no-store',
  vary: 'Cookie, Authorization',
  'x-content-type-options': 'nosniff',
};
export async function deliverMedia(
  request: Request,
  kind: MediaKind,
  rawId: string,
  preview = false,
): Promise<Response> {
  if (!isMediaEnabled(kind)) return new Response(null, { status: 404, headers: noStore });
  const parsed = mediaIdSchema.safeParse(rawId);
  if (!parsed.success) return new Response(null, { status: 404, headers: noStore });
  const range = preview ? undefined : safeRange(request.headers.get('range'));
  if (range === false) return new Response(null, { status: 416, headers: noStore });
  try {
    const viewer = await getContentViewer(request.headers);
    const authorized = await authorizeMedia(viewer, kind, parsed.data, preview);
    const key = [authorized.file._objectKey, authorized.file.filename].filter(Boolean).join('/');
    const object = await getStorage().send(
      new GetObjectCommand({
        Bucket: authorized.private ? env.S3_BUCKET_PRIVATE : env.S3_BUCKET_MEDIA,
        Key: key ?? undefined,
        ...(range ? { Range: range } : {}),
      }),
      { requestTimeout: 120_000 },
    );
    if (!object.Body) return new Response(null, { status: 404, headers: noStore });
    if (preview) {
      const bytes = await object.Body.transformToByteArray();
      const image = await sharp(bytes, { limitInputPixels: 40_000_000 })
        .rotate()
        .resize({ width: 24, height: 24, fit: 'inside', withoutEnlargement: true })
        .blur(2)
        .webp({ quality: 30 })
        .toBuffer();
      return new Response(new Uint8Array(image), {
        headers: { ...noStore, 'content-type': 'image/webp' },
      });
    }
    const headers = new Headers({
      ...noStore,
      'content-type': authorized.file.mimeType ?? 'application/octet-stream',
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
    if (error instanceof MediaAccessError)
      return new Response(null, { status: error.status, headers: noStore });
    const status: unknown =
      error && typeof error === 'object' ? Reflect.get(error, '$metadata') : undefined;
    const code: unknown =
      status && typeof status === 'object' ? Reflect.get(status, 'httpStatusCode') : undefined;
    return new Response(null, {
      status: code === 416 ? 416 : code === 404 ? 404 : 503,
      headers: noStore,
    });
  }
}

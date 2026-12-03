import 'server-only';

import { GetObjectCommand } from '@aws-sdk/client-s3';

import { isStaff } from '@/access';
import { env } from '@/lib/env';
import { getStorage } from '@/lib/s3';
import { AuthError } from '@/modules/auth/errors';
import { relationId } from '@/modules/public-content/sanitize';

import { forumError, forumNoStore } from './http';
import { validForumImageUrl } from './image-token';
import { forumContext } from './read';

export async function deliverForumImage(request: Request, rawId: string): Promise<Response> {
  try {
    if (!/^[1-9]\d{0,14}$/u.test(rawId)) throw new AuthError('forbidden', 404);
    const id = Number(rawId);
    if (!validForumImageUrl(id, new URL(request.url))) throw new AuthError('forbidden', 404);
    const { payload, req } = await forumContext(request.headers);
    const file = await payload.findByID({
      collection: 'privateMedia',
      id,
      req,
      overrideAccess: true,
      depth: 0,
    });
    if (!file.owner || !['image/jpeg', 'image/png', 'image/webp'].includes(file.mimeType ?? ''))
      throw new AuthError('forbidden', 404);
    const own = req.user && relationId(file.owner) === req.user.id;
    if (!own && !isStaff(req.user)) {
      const [threads, posts] = await Promise.all([
        payload.count({
          collection: 'threads',
          req,
          overrideAccess: false,
          where: { and: [{ images: { equals: id } }, { deletedAt: { exists: false } }] },
        }),
        payload.count({
          collection: 'posts_forum',
          req,
          overrideAccess: false,
          where: {
            and: [
              { images: { equals: id } },
              { deletedAt: { exists: false } },
              { status: { equals: 'visible' } },
            ],
          },
        }),
      ]);
      if (!threads.totalDocs && !posts.totalDocs) throw new AuthError('forbidden', 404);
    }
    const key = [file._objectKey, file.filename].filter(Boolean).join('/');
    if (!key) throw new AuthError('forbidden', 404);
    const object = await getStorage().send(
      new GetObjectCommand({ Bucket: env.S3_BUCKET_PRIVATE, Key: key }),
      { requestTimeout: 30000 },
    );
    if (!object.Body) throw new AuthError('forbidden', 404);
    return new Response(object.Body.transformToWebStream(), {
      headers: {
        ...forumNoStore,
        'content-type': file.mimeType ?? 'image/webp',
        'content-disposition': 'inline',
      },
    });
  } catch (error) {
    return forumError(error);
  }
}

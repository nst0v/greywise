import 'server-only';

import sharp from 'sharp';

import { isEnabled } from '@/config/features';
import { loadNamespace } from '@/i18n/messages';
import { AuthError } from '@/modules/auth/errors';
import { isValidImageUpload, maxUploadBytes } from '@/modules/uploads/validation';

import { forumImageUrl } from './image-token';
import { canWriteForum } from './policy';
import { forumTransaction } from './transaction';

export async function prepareForumImage(file: File) {
  if (file.size > maxUploadBytes) throw new AuthError('validation', 400);
  const data = Buffer.from(await file.arrayBuffer());
  if (!isValidImageUpload({ data, mimetype: file.type, size: file.size }))
    throw new AuthError('validation', 400);
  try {
    return await sharp(data, { limitInputPixels: 40_000_000, animated: false })
      .rotate()
      .resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    throw new AuthError('validation', 400);
  }
}
export async function uploadForumImage(form: FormData, headers: Headers) {
  if (!isEnabled('forum')) throw new AuthError('forbidden', 404);
  const file = form.get('image');
  if (!(file instanceof File)) throw new AuthError('validation', 400);
  return forumTransaction(headers, async ({ payload, req, user }) => {
    if (!canWriteForum(user)) throw new AuthError('forbidden', 403);
    const data = await prepareForumImage(file);
    const copy = await loadNamespace(user.locale, 'forum');
    const media = await payload.create({
      collection: 'privateMedia',
      req,
      locale: user.locale,
      overrideAccess: false,
      depth: 0,
      data: { owner: user.id, alt: copy.imageAlt },
      file: {
        data,
        mimetype: 'image/webp',
        name: `forum-${user.id}-${crypto.randomUUID()}.webp`,
        size: data.length,
      },
    });
    return { ok: true as const, id: media.id, url: forumImageUrl(media.id) };
  });
}

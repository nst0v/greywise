import 'server-only';

import { decide } from '@/modules/access';

import { isMediaEnabled, isPublishedMediaOwner, mediaRelationId } from './policy';

import type { ContentViewer } from '@/modules/access/viewer';
import type { Media, PrivateMedia } from '@/payload-types';

export class MediaAccessError extends Error {
  constructor(public readonly status: 403 | 404) {
    super('Media unavailable');
  }
}
export type MediaKind = 'audio' | 'video' | 'gallery';
export type AuthorizedFile = { file: Media | PrivateMedia; private: boolean; ownerId: number };

export async function authorizeMedia(
  viewer: ContentViewer,
  kind: MediaKind,
  id: number,
  preview = false,
): Promise<AuthorizedFile> {
  if (!isMediaEnabled(kind)) throw new MediaAccessError(404);
  if (preview && kind !== 'gallery') throw new MediaAccessError(403);
  const { payload, req, user, gateUser } = viewer;
  const ownerCollection = { audio: 'tracks', video: 'videos', gallery: 'galleryItems' } as const;
  let owner;
  try {
    owner = await payload.findByID({
      collection: ownerCollection[kind],
      id,
      req,
      user,
      // A gallery preview is an explicit capability exposing only 24 px derived pixels.
      overrideAccess: preview && kind === 'gallery',
      depth: 0,
    });
  } catch {
    throw new MediaAccessError(404);
  }
  if (!isPublishedMediaOwner(owner)) throw new MediaAccessError(404);
  const decision = decide(gateUser, owner.minLevel ?? 0);
  if (!preview && decision !== 'open' && decision !== 'granted') throw new MediaAccessError(403);

  if ('album' in owner && owner.album) {
    const albumId = mediaRelationId(owner.album);
    if (!albumId) throw new MediaAccessError(404);
    const collection = kind === 'audio' ? 'albums' : 'galleryAlbums';
    let album;
    try {
      album = await payload.findByID({
        collection,
        id: albumId,
        req,
        user,
        overrideAccess: preview && kind === 'gallery',
        depth: 0,
      });
    } catch {
      throw new MediaAccessError(404);
    }
    if (!isPublishedMediaOwner(album) || ('isPublished' in album && !album.isPublished))
      throw new MediaAccessError(404);
    const albumDecision = decide(gateUser, album.minLevel ?? 0);
    if (!preview && albumDecision !== 'open' && albumDecision !== 'granted')
      throw new MediaAccessError(403);
  }
  let fileId: number | undefined;
  let privateFile = true;
  if ('audio' in owner) fileId = mediaRelationId(owner.audio);
  else if ('provider' in owner && owner.provider === 'file') fileId = mediaRelationId(owner.file);
  else if ('photo' in owner && owner.photo) {
    fileId = mediaRelationId(owner.photo.value);
    privateFile = owner.photo.relationTo === 'privateMedia';
  }
  if (!fileId) throw new MediaAccessError(404);
  const file = await payload.findByID({
    collection: privateFile ? 'privateMedia' : 'media',
    id: fileId,
    req,
    // The content above is already authorized. File metadata never leaves this module.
    overrideAccess: true,
    depth: 0,
  });
  if (!file.filename) throw new MediaAccessError(404);
  if (
    (kind === 'audio' && !file.mimeType?.startsWith('audio/')) ||
    (kind === 'video' && !file.mimeType?.startsWith('video/')) ||
    (kind === 'gallery' && !file.mimeType?.startsWith('image/'))
  )
    throw new MediaAccessError(404);
  return { file, private: privateFile, ownerId: id };
}

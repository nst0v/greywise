import { APIError } from 'payload';

import { getAdminMessages } from '@/i18n/admin';

import type { CollectionBeforeChangeHook } from 'payload';

const relationId = (value: unknown): number | undefined =>
  typeof value === 'number'
    ? value
    : value && typeof value === 'object' && 'id' in value && typeof value.id === 'number'
      ? value.id
      : undefined;
const isPublic = (value: unknown) =>
  Boolean(
    value && typeof value === 'object' && 'relationTo' in value && value.relationTo === 'media',
  );

// A public upload cannot become private merely by hiding its parent gallery.
export const enforcePrivateGalleryMedia: CollectionBeforeChangeHook = async ({
  data,
  originalDoc,
  collection,
  req,
}) => {
  const doc: Record<string, unknown> = { ...originalDoc, ...data };
  const invalid = () => {
    const messages = getAdminMessages(req.i18n.language);
    throw new APIError(messages.schema.privateGalleryRequired, 400);
  };
  if (collection.slug === 'galleryItems') {
    const albumId = relationId(doc.album);
    if (!albumId) return data;
    const album = await req.payload.findByID({
      collection: 'galleryAlbums',
      id: albumId,
      req,
      overrideAccess: true,
      depth: 0,
      select: { minLevel: true },
    });
    if (
      ((album.minLevel ?? 0) > 0 || (typeof doc.minLevel === 'number' && doc.minLevel > 0)) &&
      isPublic(doc.photo)
    )
      invalid();
  } else if (
    collection.slug === 'galleryAlbums' &&
    typeof doc.minLevel === 'number' &&
    doc.minLevel > 0 &&
    originalDoc?.id
  ) {
    let page = 1,
      hasNext = true;
    while (hasNext) {
      const items = await req.payload.find({
        collection: 'galleryItems',
        req,
        overrideAccess: true,
        depth: 0,
        limit: 100,
        page,
        where: { album: { equals: originalDoc.id } },
        select: { photo: true },
      });
      if (items.docs.some((item) => isPublic(item.photo))) invalid();
      hasNext = items.hasNextPage;
      page += 1;
    }
  }
  return data;
};

import { contentAccess } from '@/access';
import { enforcePrivateGalleryMedia } from '@/modules/content/gallery-policy';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const GalleryAlbums = defineCollection({
  slug: 'galleryAlbums',
  labels: {
    singular: { ru: 'Фотоальбом', uk: 'Фотоальбом' },
    plural: { ru: 'Фотоальбомы', uk: 'Фотоальбоми' },
  },
  admin: { group: { ru: 'Музыка и видео', uk: 'Музика та відео' }, useAsTitle: 'title' },
  access: contentAccess,
  content: true,
  hooks: { beforeChange: [enforcePrivateGalleryMedia] },
  fields: [f.title(), f.slug()],
});

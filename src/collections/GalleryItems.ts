import { contentAccess } from '@/access';
import { enforcePrivateGalleryMedia } from '@/modules/content/gallery-policy';
import { validateContentWrite } from '@/modules/content/model-validation';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const GalleryItems = defineCollection({
  slug: 'galleryItems',
  labels: {
    singular: { ru: 'Фотография', uk: 'Світлина' },
    plural: { ru: 'Фотографии', uk: 'Світлини' },
  },
  admin: { group: { ru: 'Музыка и видео', uk: 'Музика та відео' }, useAsTitle: 'id' },
  access: contentAccess,
  content: true,
  hooks: { beforeValidate: [validateContentWrite], beforeChange: [enforcePrivateGalleryMedia] },
  fields: [
    f.rel('album', ['Альбом', 'Альбом'], 'galleryAlbums', { required: true }),
    f.rel('photo', ['Фотография', 'Світлина'], ['media', 'privateMedia'], { required: true }),
    f.textarea('caption', ['Подпись', 'Підпис'], { localized: true }),
    f.number('minLevel', ['Уровень доступа', 'Рівень доступу'], { defaultValue: 0, min: 0 }),
    f.text('blurhash', ['Размытый предпросмотр', 'Розмитий перегляд']),
    f.date('takenAt', ['Дата съёмки', 'Дата знімання']),
  ],
});

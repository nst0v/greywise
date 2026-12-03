import { contentAccess } from '@/access';
import { readAlbums } from '@/modules/content/model-access';
import { validateContentWrite } from '@/modules/content/model-validation';
import { defineCollection } from '@/modules/schema/collection';
import { albumTypes, musicPlatforms } from '@/modules/schema/content-constants';
import { f } from '@/modules/schema/fields';

export const Albums = defineCollection({
  slug: 'albums',
  labels: { singular: { ru: 'Релиз', uk: 'Реліз' }, plural: { ru: 'Релизы', uk: 'Релізи' } },
  admin: { group: { ru: 'Музыка и видео', uk: 'Музика та відео' }, useAsTitle: 'title' },
  access: { ...contentAccess, read: readAlbums },
  content: true,
  hooks: { beforeValidate: [validateContentWrite] },
  fields: [
    f.title(),
    f.slug(),
    f.textarea('description', ['Описание', 'Опис'], { localized: true }),
    f.select('type', ['Тип релиза', 'Тип релізу'], albumTypes, {
      required: true,
      defaultValue: 'album',
      options: [
        { value: 'album', label: { ru: 'Альбом', uk: 'Альбом' } },
        { value: 'single', label: { ru: 'Сингл', uk: 'Сингл' } },
        { value: 'ep', label: { ru: 'Мини-альбом', uk: 'Мініальбом' } },
        { value: 'live', label: { ru: 'Концертная запись', uk: 'Концертний запис' } },
      ],
    }),
    f.date('releaseDate', ['Дата выхода', 'Дата виходу']),
    f.rel('cover', ['Обложка', 'Обкладинка'], 'media'),
    f.array(
      'links',
      ['Ссылки', 'Посилання'],
      [
        f.select('platform', ['Площадка', 'Платформа'], musicPlatforms, {
          required: true,
          options: [
            { value: 'spotify', label: { ru: 'Spotify', uk: 'Spotify' } },
            { value: 'appleMusic', label: { ru: 'Apple Music', uk: 'Apple Music' } },
            { value: 'youtubeMusic', label: { ru: 'YouTube Music', uk: 'YouTube Music' } },
            { value: 'vk', label: { ru: 'ВКонтакте', uk: 'ВКонтакті' } },
            { value: 'yandexMusic', label: { ru: 'Яндекс Музыка', uk: 'Яндекс Музика' } },
            { value: 'other', label: { ru: 'Другая площадка', uk: 'Інша платформа' } },
          ],
        }),
        f.text('url', ['Адрес', 'Адреса'], { required: true }),
      ],
    ),
    f.checkbox('isPublished', ['Показывать релиз', 'Показувати реліз'], { defaultValue: false }),
  ],
});

import { contentAccess } from '@/access';
import { validateContentWrite } from '@/modules/content/model-validation';
import { defineCollection } from '@/modules/schema/collection';
import { reelKinds, reelPlatforms } from '@/modules/schema/content-constants';
import { f } from '@/modules/schema/fields';

export const Reels = defineCollection({
  slug: 'reels',
  labels: {
    singular: { ru: 'Короткое видео', uk: 'Коротке відео' },
    plural: { ru: 'Короткие видео', uk: 'Короткі відео' },
  },
  admin: {
    group: { ru: 'Музыка и видео', uk: 'Музика та відео' },
    useAsTitle: 'title',
    defaultColumns: ['title', 'poster', 'views', 'likes', 'sort'],
  },
  access: contentAccess,
  content: true,
  hooks: { beforeValidate: [validateContentWrite] },
  fields: [
    f.select('platform', ['Площадка', 'Платформа'], reelPlatforms, {
      required: true,
      options: [
        { value: 'instagram', label: { ru: 'Instagram', uk: 'Instagram' } },
        { value: 'tiktok', label: { ru: 'TikTok', uk: 'TikTok' } },
        { value: 'youtube', label: { ru: 'YouTube', uk: 'YouTube' } },
        { value: 'vk', label: { ru: 'ВКонтакте', uk: 'ВКонтакті' } },
      ],
    }),
    f.select('kind', ['Формат', 'Формат'], reelKinds, {
      required: true,
      defaultValue: 'reel',
      options: [
        { value: 'reel', label: { ru: 'Рилс', uk: 'Рілс' } },
        { value: 'story', label: { ru: 'История', uk: 'Історія' } },
        { value: 'clip', label: { ru: 'Клип', uk: 'Кліп' } },
      ],
    }),
    f.title(),
    f.rel('poster', ['Постер', 'Постер'], 'media'),
    f.rel('video', ['Видеофайл', 'Відеофайл'], 'privateMedia'),
    f.text('url', ['Ссылка', 'Посилання']),
    f.counter('views', ['Просмотры', 'Перегляди']),
    f.counter('likes', ['Отметки нравится', 'Вподобання']),
    f.rel(
      'linkedItem',
      ['Связанный материал', 'Пов’язаний матеріал'],
      ['posts', 'tracks', 'events', 'courses', 'fanUploads'],
    ),
    f.number('sort', ['Порядок', 'Порядок'], { defaultValue: 0 }),
    f.checkbox('isFeatured', ['Показывать на главной', 'Показувати на головній']),
  ],
});

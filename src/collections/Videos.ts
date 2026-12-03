import { contentAccess } from '@/access';
import { validateContentWrite } from '@/modules/content/model-validation';
import { defineCollection } from '@/modules/schema/collection';
import { videoProviders } from '@/modules/schema/content-constants';
import { f } from '@/modules/schema/fields';

export const Videos = defineCollection({
  slug: 'videos',
  labels: { singular: { ru: 'Видео', uk: 'Відео' }, plural: { ru: 'Видео', uk: 'Відео' } },
  admin: { group: { ru: 'Музыка и видео', uk: 'Музика та відео' }, useAsTitle: 'title' },
  access: contentAccess,
  content: true,
  hooks: { beforeValidate: [validateContentWrite] },
  fields: [
    f.title(),
    f.slug(),
    f.textarea('description', ['Описание', 'Опис'], { localized: true }),
    f.rich('transcript', ['Расшифровка видео', 'Розшифрування відео'], { localized: true }),
    f.select('provider', ['Источник', 'Джерело'], videoProviders, {
      required: true,
      defaultValue: 'youtube',
      options: [
        { value: 'youtube', label: { ru: 'YouTube', uk: 'YouTube' } },
        { value: 'vk', label: { ru: 'ВКонтакте', uk: 'ВКонтакті' } },
        { value: 'file', label: { ru: 'Загруженный файл', uk: 'Завантажений файл' } },
      ],
    }),
    f.text('externalId', ['Идентификатор на площадке', 'Ідентифікатор на платформі']),
    f.rel('file', ['Видеофайл', 'Відеофайл'], 'privateMedia'),
    f.rel('poster', ['Постер', 'Постер'], 'media'),
    f.number('minLevel', ['Уровень доступа', 'Рівень доступу'], { defaultValue: 0, min: 0 }),
    f.array(
      'chapters',
      ['Главы', 'Розділи'],
      [
        f.number('startsAt', ['Начало, секунды', 'Початок, секунди'], { required: true, min: 0 }),
        f.text('title', ['Название', 'Назва'], { required: true, localized: true }),
      ],
    ),
    f.rel('thread', ['Обсуждение', 'Обговорення'], 'threads'),
  ],
});

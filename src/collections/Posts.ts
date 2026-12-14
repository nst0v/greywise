import { BlocksFeature, lexicalEditor } from '@payloadcms/richtext-lexical';

import { contentAccess, isEditor } from '@/access';
import { adminCenterCopy } from '@/modules/admin-center/copy';
import { postCoverOptions } from '@/modules/admin-center/post-cover';
import { validateContentWrite } from '@/modules/content/model-validation';
import { updateReadingTime } from '@/modules/content/reading-time';
import { datePublishedPost } from '@/modules/feed/publication';
import { series, formats } from '@/modules/feed/series';
import { portalBlocks } from '@/modules/schema/blocks';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const Posts = defineCollection({
  slug: 'posts',
  labels: {
    singular: { ru: 'Публикация', uk: 'Публікація' },
    plural: { ru: 'Публикации', uk: 'Публікації' },
  },
  admin: { group: { ru: 'Блог', uk: 'Блог' }, useAsTitle: 'title' },
  access: contentAccess,
  content: true,
  hooks: {
    beforeValidate: [validateContentWrite],
    beforeChange: [datePublishedPost, updateReadingTime],
  },
  fields: [
    f.title(),
    f.slug(),
    f.text('subtitle', ['Подзаголовок', 'Підзаголовок'], { localized: true }),
    f.textarea('excerpt', ['Коротко', 'Коротко'], { localized: true, maxLength: 600 }),
    f.rich('body', ['Текст', 'Текст'], {
      localized: true,
      required: true,
      editor: lexicalEditor({
        features: ({ defaultFeatures }) => [
          ...defaultFeatures,
          BlocksFeature({ blocks: portalBlocks }),
        ],
      }),
    }),
    f.rel('cover', [adminCenterCopy.ru.cover, adminCenterCopy.uk.cover], 'media', {
      filterOptions: ({ req }) => postCoverOptions(req),
      admin: {
        description: { ru: adminCenterCopy.ru.coverHint, uk: adminCenterCopy.uk.coverHint },
      },
    }),
    f.select('series', ['Серия', 'Серія'], Object.keys(series), {
      options: Object.entries(series).map(([value, label]) => ({ value, label })),
    }),
    f.select('format', ['Раздел блога', 'Розділ блогу'], Object.keys(formats), {
      options: Object.entries(formats).map(([value, label]) => ({ value, label })),
    }),
    f.rel('category', ['Рубрика', 'Рубрика'], 'postCategories'),
    f.array(
      'tags',
      ['Метки', 'Позначки'],
      [f.text('text', ['Метка', 'Позначка'], { required: true, localized: true })],
    ),
    f.rel('author', ['Автор', 'Автор'], 'users', { required: true }),
    f.number('minLevel', ['Уровень доступа', 'Рівень доступу'], { min: 0, defaultValue: 0 }),
    f.number('readingTime', ['Минут на чтение', 'Хвилин на читання'], {
      min: 0,
      admin: { readOnly: true },
      access: { create: () => false, update: () => false },
    }),
    f.checkbox('pinned', ['Закрепить', 'Закріпити'], {
      admin: {
        description: { ru: adminCenterCopy.ru.postPriority, uk: adminCenterCopy.uk.postPriority },
      },
    }),
    f.text('legacyUrl', ['Старый адрес', 'Стара адреса']),
    f.text('legacyId', ['Старый идентификатор', 'Старий ідентифікатор'], { unique: true }),
    f.json('migrationNotes', ['Отчёт переноса', 'Звіт перенесення'], {
      admin: { readOnly: true },
      access: { read: ({ req }) => isEditor(req.user) },
    }),
    f.rel('thread', ['Обсуждение', 'Обговорення'], 'threads'),
    f.group(
      'seo',
      ['Поисковое описание', 'Пошуковий опис'],
      [
        f.text('title', ['Заголовок', 'Заголовок']),
        f.textarea('description', ['Описание', 'Опис']),
        f.rel('image', ['Изображение', 'Зображення'], 'media'),
      ],
      { localized: true },
    ),
  ],
});

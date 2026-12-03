import { f } from './fields';

import type { Block } from 'payload';

export const portalBlocks: Block[] = [
  {
    slug: 'callout',
    labels: {
      singular: { ru: 'Заметка на полях', uk: 'Нотатка на полях' },
      plural: { ru: 'Заметки на полях', uk: 'Нотатки на полях' },
    },
    fields: [
      f.text('title', ['Заголовок', 'Заголовок']),
      f.textarea('text', ['Текст', 'Текст'], { required: true }),
    ],
  },
  {
    slug: 'pullQuote',
    labels: { singular: { ru: 'Цитата', uk: 'Цитата' }, plural: { ru: 'Цитаты', uk: 'Цитати' } },
    fields: [
      f.textarea('text', ['Цитата', 'Цитата'], { required: true }),
      f.text('attribution', ['Подпись', 'Підпис']),
    ],
  },
  {
    slug: 'gallery',
    labels: {
      singular: { ru: 'Галерея', uk: 'Галерея' },
      plural: { ru: 'Галереи', uk: 'Галереї' },
    },
    fields: [
      f.rel('images', ['Фотографии', 'Світлини'], 'media', { required: true, hasMany: true }),
    ],
  },
  {
    slug: 'courseCTA',
    labels: {
      singular: { ru: 'Приглашение на курс', uk: 'Запрошення на курс' },
      plural: { ru: 'Приглашения на курсы', uk: 'Запрошення на курси' },
    },
    fields: [
      f.rel('course', ['Курс', 'Курс'], 'courses', { required: true }),
      f.text('buttonLabel', ['Текст кнопки', 'Текст кнопки']),
    ],
  },
  {
    slug: 'image',
    labels: {
      singular: { ru: 'Изображение', uk: 'Зображення' },
      plural: { ru: 'Изображения', uk: 'Зображення' },
    },
    fields: [
      f.rel('image', ['Изображение', 'Зображення'], 'media', { required: true }),
      f.text('caption', ['Подпись', 'Підпис']),
    ],
  },
  {
    slug: 'embed',
    labels: {
      singular: { ru: 'Ссылка на видео', uk: 'Посилання на відео' },
      plural: { ru: 'Ссылки на видео', uk: 'Посилання на відео' },
    },
    fields: [
      f.text('url', ['Адрес', 'Адреса'], { required: true }),
      f.text('title', ['Подпись', 'Підпис']),
    ],
  },
  {
    slug: 'hero',
    labels: {
      singular: { ru: 'Обложка', uk: 'Обкладинка' },
      plural: { ru: 'Обложки', uk: 'Обкладинки' },
    },
    fields: [
      f.text('title', ['Заголовок', 'Заголовок'], { required: true }),
      f.textarea('text', ['Текст', 'Текст']),
      f.rel('image', ['Изображение', 'Зображення'], 'media'),
      f.text('buttonLabel', ['Текст кнопки', 'Текст кнопки']),
      f.text('buttonPath', ['Путь кнопки', 'Шлях кнопки']),
    ],
  },
  {
    slug: 'reelsField',
    labels: {
      singular: { ru: 'Поле коротких видео', uk: 'Поле коротких відео' },
      plural: { ru: 'Поля коротких видео', uk: 'Поля коротких відео' },
    },
    fields: [f.rel('reels', ['Видео', 'Відео'], 'reels', { hasMany: true })],
  },
  {
    slug: 'manifesto',
    labels: {
      singular: { ru: 'Манифест', uk: 'Маніфест' },
      plural: { ru: 'Манифесты', uk: 'Маніфести' },
    },
    fields: [
      f.text('title', ['Заголовок', 'Заголовок']),
      f.textarea('text', ['Текст', 'Текст'], { required: true }),
    ],
  },
  {
    slug: 'audienceChecklist',
    labels: {
      singular: { ru: 'Кому близко', uk: 'Кому відгукнеться' },
      plural: { ru: 'Списки для аудитории', uk: 'Списки для аудиторії' },
    },
    fields: [
      f.text('title', ['Заголовок', 'Заголовок']),
      f.array(
        'items',
        ['Пункты', 'Пункти'],
        [f.text('text', ['Текст', 'Текст'], { required: true })],
      ),
    ],
  },
  {
    slug: 'statsRow',
    labels: {
      singular: { ru: 'Строка чисел', uk: 'Рядок чисел' },
      plural: { ru: 'Строки чисел', uk: 'Рядки чисел' },
    },
    fields: [
      f.array(
        'items',
        ['Значения', 'Значення'],
        [
          f.text('value', ['Значение', 'Значення'], { required: true }),
          f.text('label', ['Подпись', 'Підпис'], { required: true }),
        ],
      ),
    ],
  },
  {
    slug: 'filmStrip',
    labels: {
      singular: { ru: 'Фотоплёнка', uk: 'Фотоплівка' },
      plural: { ru: 'Фотоплёнки', uk: 'Фотоплівки' },
    },
    fields: [
      f.rel('images', ['Фотографии', 'Світлини'], 'media', { hasMany: true }),
      f.text('caption', ['Подпись', 'Підпис']),
    ],
  },
  {
    slug: 'episodeCarousel',
    labels: {
      singular: { ru: 'Эпизоды', uk: 'Епізоди' },
      plural: { ru: 'Ленты эпизодов', uk: 'Стрічки епізодів' },
    },
    fields: [
      f.rel('course', ['Курс', 'Курс'], 'courses', { required: true }),
      f.text('title', ['Заголовок', 'Заголовок']),
    ],
  },
  {
    slug: 'columnList',
    labels: {
      singular: { ru: 'Список в колонках', uk: 'Список у колонках' },
      plural: { ru: 'Списки в колонках', uk: 'Списки у колонках' },
    },
    fields: [
      f.text('title', ['Заголовок', 'Заголовок']),
      f.array(
        'items',
        ['Пункты', 'Пункти'],
        [f.text('text', ['Текст', 'Текст'], { required: true })],
      ),
    ],
  },
  {
    slug: 'plans',
    labels: {
      singular: { ru: 'Тарифы', uk: 'Тарифи' },
      plural: { ru: 'Блоки тарифов', uk: 'Блоки тарифів' },
    },
    fields: [
      f.rel('course', ['Курс', 'Курс'], 'courses'),
      f.rel('plans', ['Подписки', 'Підписки'], 'plans', { hasMany: true }),
    ],
  },
  {
    slug: 'chatFAQ',
    labels: {
      singular: { ru: 'Ответы в чате', uk: 'Відповіді в чаті' },
      plural: { ru: 'Блоки ответов', uk: 'Блоки відповідей' },
    },
    fields: [
      f.text('title', ['Заголовок', 'Заголовок']),
      f.rel('items', ['Вопросы', 'Запитання'], 'faqs', { hasMany: true }),
    ],
  },
  {
    slug: 'viewfinderCTA',
    labels: {
      singular: { ru: 'Приглашение в кадре', uk: 'Запрошення в кадрі' },
      plural: { ru: 'Приглашения в кадре', uk: 'Запрошення в кадрі' },
    },
    fields: [
      f.text('title', ['Заголовок', 'Заголовок']),
      f.text('buttonLabel', ['Текст кнопки', 'Текст кнопки']),
      f.text('buttonPath', ['Путь кнопки', 'Шлях кнопки']),
    ],
  },
  {
    slug: 'richText',
    labels: {
      singular: { ru: 'Текстовый блок', uk: 'Текстовий блок' },
      plural: { ru: 'Текстовые блоки', uk: 'Текстові блоки' },
    },
    fields: [f.rich('body', ['Текст', 'Текст'], { required: true })],
  },
  {
    slug: 'videoEmbed',
    labels: {
      singular: { ru: 'Видеовставка', uk: 'Відеовставка' },
      plural: { ru: 'Видеовставки', uk: 'Відеовставки' },
    },
    fields: [
      f.rel('video', ['Видео', 'Відео'], 'videos', { required: true }),
      f.text('caption', ['Подпись', 'Підпис']),
    ],
  },
  {
    slug: 'divider',
    labels: {
      singular: { ru: 'Разделитель', uk: 'Розділювач' },
      plural: { ru: 'Разделители', uk: 'Розділювачі' },
    },
    fields: [],
  },
];

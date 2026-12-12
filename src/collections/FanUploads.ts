import { isEditor, isStaff, isOwner, staffAccess } from '@/access';
import {
  protectedCommunityField,
  readFanUploads,
  readModerationField,
} from '@/modules/community/access';
import { validateCommunityWrite } from '@/modules/community/validation';
import { moderationFields } from '@/modules/moderation/fields';
import { checkCommunityContent } from '@/modules/moderation/hooks';
import { defineCollection } from '@/modules/schema/collection';
import {
  communityOptions,
  communityLanguages,
  uploadKinds,
  uploadSources,
  uploadStatuses,
} from '@/modules/schema/community-constants';
import { f } from '@/modules/schema/fields';

const internalRead = ({
  req,
  doc,
}: {
  req: import('payload').PayloadRequest;
  doc?: Record<string, unknown>;
}) => isStaff(req.user) || isOwner(req.user, doc?.author);
const internalField = {
  read: internalRead,
  create: ({ req }: { req: import('payload').PayloadRequest }) =>
    isStaff(req.user) || req.context.fanMutation === true,
  update: ({ req }: { req: import('payload').PayloadRequest }) =>
    isStaff(req.user) || req.context.fanMutation === true,
};

export const FanUploads = defineCollection({
  slug: 'fanUploads',
  labels: {
    singular: { ru: 'Работа фаната', uk: 'Робота шанувальника' },
    plural: { ru: 'Работы фанатов', uk: 'Роботи шанувальників' },
  },
  admin: { group: { ru: 'Работы фанатов', uk: 'Роботи шанувальників' } },
  endpoints: [],
  access: {
    ...staffAccess,
    read: readFanUploads,
    create: ({ req, data }) =>
      isStaff(req.user) || (req.context.fanMutation === true && isOwner(req.user, data?.author)),
    update: ({ req }) =>
      isStaff(req.user) ||
      (req.context.fanMutation === true && req.user ? { author: { equals: req.user.id } } : false),
    delete: ({ req }) =>
      isStaff(req.user) ||
      (req.context.fanMutation === true && req.user ? { author: { equals: req.user.id } } : false),
  },

  hooks: { beforeValidate: [validateCommunityWrite], beforeChange: [checkCommunityContent] },
  fields: [
    ...moderationFields,
    f.rel('author', ['Автор', 'Автор'], 'users', {
      required: true,
      access: { update: () => false },
    }),
    f.select('kind', ['Формат', 'Формат'], uploadKinds, {
      options: communityOptions(uploadKinds),
      required: true,
    }),
    f.select('source', ['Источник', 'Джерело'], uploadSources, {
      options: communityOptions(uploadSources),
      required: true,
      defaultValue: 'upload',
    }),
    f.rel('media', ['Файл', 'Файл'], 'media'),
    f.rel('poster', ['Обложка', 'Обкладинка'], 'media'),
    f.number('durationSec', ['Длительность в секундах', 'Тривалість у секундах'], { min: 0 }),
    f.textarea('caption', ['Подпись', 'Підпис'], { maxLength: 300 }),
    f.text('tags', ['Метки', 'Позначки'], { hasMany: true, maxRows: 5 }),
    f.textarea('textBody', ['Текст работы', 'Текст роботи'], { maxLength: 3000 }),
    f.text('externalUrl', ['Ссылка на видео', 'Посилання на відео']),
    f.checkbox('rightsConfirmed', ['Права подтверждены', 'Права підтверджено']),
    f.checkbox('isAdult', ['Для взрослых', 'Для дорослих']),
    f.checkbox('cityOptIn', ['Показывать город', 'Показувати місто']),
    f.checkbox('shareAttribution', ['Имя на карточке', 'Ім’я на картці']),
    f.number('trimStart', ['Начало фрагмента', 'Початок уривка'], { min: 0 }),
    f.number('trimEnd', ['Конец фрагмента', 'Кінець уривка'], { min: 0 }),
    f.text('originalKey', ['Оригинал в хранилище', 'Оригінал у сховищі'], {
      access: internalField,
    }),
    f.text('processedKey', ['Обработанный файл', 'Оброблений файл'], { access: internalField }),
    f.text('posterKey', ['Обложка в хранилище', 'Обкладинка у сховищі'], { access: internalField }),
    f.json('variants', ['Версии изображения', 'Версії зображення'], { access: internalField }),
    f.text('blurhash', ['Размытое превью', 'Розмите прев’ю']),
    f.select(
      'processingStatus',
      ['Обработка', 'Обробка'],
      ['queued', 'processing', 'ready', 'failed'],
      {
        options: [
          { value: 'queued', label: { ru: 'В очереди', uk: 'У черзі' } },
          { value: 'processing', label: { ru: 'Обрабатывается', uk: 'Обробляється' } },
          { value: 'ready', label: { ru: 'Готово', uk: 'Готово' } },
          { value: 'failed', label: { ru: 'Ошибка', uk: 'Помилка' } },
        ],
        access: { ...internalField, read: () => true },
      },
    ),
    f.date('deletedAt', ['Удалено', 'Видалено'], { access: internalField }),
    f.text('processingReason', ['Ошибка обработки', 'Помилка обробки'], { access: internalField }),
    f.select('language', ['Язык', 'Мова'], communityLanguages, {
      options: communityOptions(communityLanguages),
      required: true,
      defaultValue: 'ru',
    }),
    f.text('city', ['Город', 'Місто'], { maxLength: 120 }),
    f.text('countryCode', ['Код страны', 'Код країни'], { minLength: 2, maxLength: 2 }),
    f.select('status', ['Проверка', 'Перевірка'], uploadStatuses, {
      options: communityOptions(uploadStatuses),
      required: true,
      defaultValue: 'pending',
      access: protectedCommunityField,
    }),
    f.textarea('rejectedReason', ['Причина отказа', 'Причина відмови'], {
      access: { ...protectedCommunityField, read: readModerationField },
    }),
    f.counter('likesCount', ['Нравится', 'Вподобання']),
    f.counter('viewsCount', ['Просмотры', 'Перегляди']),
    f.rel('contest', ['Конкурс', 'Конкурс'], 'contests'),
    f.rel('linkedEvent', ['Событие', 'Подія'], 'events'),
    f.rel('linkedTrack', ['Трек', 'Трек'], 'tracks'),
    f.text('perceptualHash', ['Отпечаток файла', 'Відбиток файлу'], {
      access: { ...protectedCommunityField, read: ({ req }) => isStaff(req.user) },
    }),
    f.date('approvedAt', ['Одобрено', 'Схвалено'], { access: protectedCommunityField }),
    f.checkbox('editorPick', ['Выбор greywiese', 'Вибір greywiese'], {
      access: { create: ({ req }) => isEditor(req.user), update: ({ req }) => isEditor(req.user) },
    }),
    f.checkbox('isFanVideoOfTheWeek', ['Видео недели', 'Відео тижня'], {
      access: protectedCommunityField,
    }),
    f.rel('artistReply', ['Ответ артиста', 'Відповідь артиста'], 'videos', {
      access: protectedCommunityField,
    }),
  ],
});

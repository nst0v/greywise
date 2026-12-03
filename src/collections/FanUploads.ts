import { isStaff, staffAccess } from '@/access';
import {
  protectedCommunityField,
  readFanUploads,
  readModerationField,
} from '@/modules/community/access';
import { validateCommunityWrite } from '@/modules/community/validation';
import { defineCollection } from '@/modules/schema/collection';
import {
  communityOptions,
  communityLanguages,
  uploadKinds,
  uploadSources,
  uploadStatuses,
} from '@/modules/schema/community-constants';
import { f } from '@/modules/schema/fields';

export const FanUploads = defineCollection({
  slug: 'fanUploads',
  labels: {
    singular: { ru: 'Работа фаната', uk: 'Робота шанувальника' },
    plural: { ru: 'Работы фанатов', uk: 'Роботи шанувальників' },
  },
  admin: { group: { ru: 'Работы фанатов', uk: 'Роботи шанувальників' } },
  access: { ...staffAccess, read: readFanUploads },

  hooks: { beforeValidate: [validateCommunityWrite] },
  fields: [
    f.rel('author', ['Автор', 'Автор'], 'users', { required: true }),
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
    f.textarea('caption', ['Подпись', 'Підпис'], { maxLength: 4000 }),
    f.text('tags', ['Метки', 'Позначки'], { hasMany: true }),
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
    f.checkbox('isFanVideoOfTheWeek', ['Видео недели', 'Відео тижня'], {
      access: protectedCommunityField,
    }),
    f.rel('artistReply', ['Ответ артиста', 'Відповідь артиста'], 'videos', {
      access: protectedCommunityField,
    }),
  ],
});

import { isOwner, isStaff, staffAccess } from '@/access';
import { protectedCommunityField, readSafetyRecord } from '@/modules/community/access';
import { defineCollection } from '@/modules/schema/collection';
import {
  communityOptions,
  moderationTargets,
  reportPriorities,
  reportReasons,
  reportStatuses,
} from '@/modules/schema/community-constants';
import { f } from '@/modules/schema/fields';

export const Reports = defineCollection({
  slug: 'reports',
  labels: { singular: { ru: 'Жалоба', uk: 'Скарга' }, plural: { ru: 'Жалобы', uk: 'Скарги' } },
  admin: { group: { ru: 'Безопасность', uk: 'Безпека' } },
  access: {
    ...staffAccess,
    read: readSafetyRecord('reporter'),
    create: ({ req, data }) =>
      isStaff(req.user) ||
      ((req.context.forumMutation === true || req.context.safetyMutation === true) &&
        isOwner(req.user, data?.reporter)),
  },

  indexes: [{ fields: ['status', 'priorityRank', 'createdAt'] }],
  fields: [
    f.select('locale', ['Язык ответа', 'Мова відповіді'], ['ru', 'uk'], {
      required: true,
      defaultValue: 'ru',
      options: [
        { value: 'ru', label: { ru: 'Русский', uk: 'Російська' } },
        { value: 'uk', label: { ru: 'Украинский', uk: 'Українська' } },
      ],
    }),
    f.number('priorityRank', ['Очередь', 'Черга'], {
      min: 1,
      max: 3,
      defaultValue: 2,
      access: protectedCommunityField,
    }),
    f.textarea('resolution', ['Ответ', 'Відповідь'], {
      maxLength: 4000,
      access: protectedCommunityField,
    }),
    f.rel('reporter', ['Кто сообщил', 'Хто повідомив'], 'users', { required: true }),
    f.select('targetCollection', ['Раздел', 'Розділ'], moderationTargets, {
      options: communityOptions(moderationTargets),
      required: true,
    }),
    f.number('targetId', ['Запись', 'Запис'], { required: true, min: 1 }),
    f.select('reason', ['Причина', 'Причина'], reportReasons, {
      options: communityOptions(reportReasons),
      required: true,
    }),
    f.textarea('details', ['Подробности', 'Подробиці'], { maxLength: 4000 }),
    f.select('status', ['Состояние', 'Стан'], reportStatuses, {
      options: communityOptions(reportStatuses),
      required: true,
      defaultValue: 'pending',
      access: protectedCommunityField,
    }),
    f.rel('handledBy', ['Кто рассмотрел', 'Хто розглянув'], 'users', {
      access: protectedCommunityField,
    }),
    f.date('handledAt', ['Рассмотрена', 'Розглянуто'], { access: protectedCommunityField }),
    f.select('priority', ['Приоритет', 'Пріоритет'], reportPriorities, {
      options: communityOptions(reportPriorities),
      defaultValue: 'normal',
      access: protectedCommunityField,
    }),
  ],
});

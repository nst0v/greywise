import { isOwner, isStaff, staffAccess } from '@/access';
import { protectedCommunityField, readSafetyRecord } from '@/modules/community/access';
import { defineCollection } from '@/modules/schema/collection';
import {
  communityOptions,
  communityTargets,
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
      (req.context.forumMutation === true && isOwner(req.user, data?.reporter)),
  },

  fields: [
    f.rel('reporter', ['Кто сообщил', 'Хто повідомив'], 'users', { required: true }),
    f.select('targetCollection', ['Раздел', 'Розділ'], communityTargets, {
      options: communityOptions(communityTargets),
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

import { isOwner, isStaff, staffAccess } from '@/access';
import { protectedCommunityField, readSafetyRecord } from '@/modules/community/access';
import { defineCollection } from '@/modules/schema/collection';
import { communityOptions, appealStatuses } from '@/modules/schema/community-constants';
import { f } from '@/modules/schema/fields';

export const Appeals = defineCollection({
  slug: 'appeals',
  labels: {
    singular: { ru: 'Обращение', uk: 'Звернення' },
    plural: { ru: 'Обращения', uk: 'Звернення' },
  },
  admin: { group: { ru: 'Безопасность', uk: 'Безпека' } },
  access: {
    ...staffAccess,
    read: readSafetyRecord('user'),
    create: ({ req, data }) =>
      isStaff(req.user) ||
      (typeof req.context.safetyAppealUser === 'number' &&
        req.context.safetyAppealUser === data?.user) ||
      (req.context.safetyMutation === true && isOwner(req.user, data?.user)),
    update: ({ req }) => isStaff(req.user) && req.context.safetyMutation === true,
    delete: () => false,
  },

  fields: [
    f.select('locale', ['Язык ответа', 'Мова відповіді'], ['ru', 'uk'], {
      defaultValue: 'ru',
      options: [
        { value: 'ru', label: { ru: 'Русский', uk: 'Російська' } },
        { value: 'uk', label: { ru: 'Украинский', uk: 'Українська' } },
      ],
    }),
    f.textarea('resolution', ['Ответ', 'Відповідь'], {
      maxLength: 4000,
      access: protectedCommunityField,
    }),
    f.date('decidedAt', ['Рассмотрена', 'Розглянуто'], { access: protectedCommunityField }),
    f.rel('user', ['Пользователь', 'Користувач'], 'users', { required: true }),
    f.rel('action', ['Действие модерации', 'Модераторська дія'], 'moderationActions', {
      required: true,
    }),
    f.textarea('message', ['Сообщение', 'Повідомлення'], { required: true, maxLength: 4000 }),
    f.select('status', ['Решение', 'Рішення'], appealStatuses, {
      options: communityOptions(appealStatuses),
      required: true,
      defaultValue: 'pending',
      access: protectedCommunityField,
    }),
    f.rel('decidedBy', ['Кто принял решение', 'Хто ухвалив рішення'], 'users', {
      access: protectedCommunityField,
    }),
  ],
});

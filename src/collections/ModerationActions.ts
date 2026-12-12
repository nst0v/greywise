import { adminOnly, staffAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import {
  communityOptions,
  moderationTargets,
  moderationActionTypes,
} from '@/modules/schema/community-constants';
import { f } from '@/modules/schema/fields';

export const ModerationActions = defineCollection({
  slug: 'moderationActions',
  labels: {
    singular: { ru: 'Действие модерации', uk: 'Модераторська дія' },
    plural: { ru: 'Действия модерации', uk: 'Модераторські дії' },
  },
  admin: { group: { ru: 'Безопасность', uk: 'Безпека' } },
  access: { ...staffAccess, read: adminOnly, update: () => false, delete: () => false },

  fields: [
    f.json('previousState', ['До решения', 'До рішення']),
    f.rel('report', ['Жалоба', 'Скарга'], 'reports'),
    f.rel('moderator', ['Модератор', 'Модератор'], 'users', { required: true }),
    f.rel('targetUser', ['Пользователь', 'Користувач'], 'users'),
    f.select('targetCollection', ['Раздел', 'Розділ'], moderationTargets, {
      options: communityOptions(moderationTargets),
    }),
    f.number('targetId', ['Запись', 'Запис'], { min: 1 }),
    f.select('action', ['Действие', 'Дія'], moderationActionTypes, {
      options: communityOptions(moderationActionTypes),
      required: true,
    }),
    f.textarea('reason', ['Причина', 'Причина'], { required: true, maxLength: 2000 }),
    f.number('durationMinutes', ['Срок в минутах', 'Термін у хвилинах'], { min: 1 }),
  ],
});

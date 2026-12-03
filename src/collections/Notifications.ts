import { ownerAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { communityOptions, notificationTypes } from '@/modules/schema/community-constants';
import { f } from '@/modules/schema/fields';

export const Notifications = defineCollection({
  slug: 'notifications',
  labels: {
    singular: { ru: 'Уведомление', uk: 'Сповіщення' },
    plural: { ru: 'Уведомления', uk: 'Сповіщення' },
  },
  admin: { group: { ru: 'Уведомления', uk: 'Сповіщення' } },
  access: ownerAccess('user'),

  fields: [
    f.rel('user', ['Пользователь', 'Користувач'], 'users', { required: true }),
    f.select('type', ['Событие', 'Подія'], notificationTypes, {
      options: communityOptions(notificationTypes),
      required: true,
    }),
    { name: 'payload', type: 'json', label: { ru: 'Данные', uk: 'Дані' } },
    f.date('readAt', ['Прочитано', 'Прочитано']),
    f.text('groupKey', ['Группа', 'Група']),
    f.text('dedupeKey', ['Ключ события', 'Ключ події'], {
      unique: true,
      admin: { readOnly: true },
    }),
  ],
});

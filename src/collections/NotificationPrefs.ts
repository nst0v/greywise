import { ownerAccess } from '@/access';
import { getAdminMessages } from '@/i18n/admin';
import { timezoneSchema } from '@/modules/account/policies';
import { validateCommunityWrite } from '@/modules/community/validation';
import { defineCollection } from '@/modules/schema/collection';
import {
  communityOptions,
  notificationChannels,
  notificationTypes,
} from '@/modules/schema/community-constants';
import { f } from '@/modules/schema/fields';

import type { PayloadRequest } from 'payload';

export const NotificationPrefs = defineCollection({
  slug: 'notificationPrefs',
  labels: {
    singular: { ru: 'Настройка уведомлений', uk: 'Налаштування сповіщень' },
    plural: { ru: 'Настройки уведомлений', uk: 'Налаштування сповіщень' },
  },
  admin: { group: { ru: 'Уведомления', uk: 'Сповіщення' } },
  access: ownerAccess('user'),
  indexes: [{ fields: ['user', 'channel', 'type'], unique: true }],
  hooks: { beforeValidate: [validateCommunityWrite] },
  fields: [
    f.rel('user', ['Пользователь', 'Користувач'], 'users', { required: true }),
    f.select('channel', ['Канал', 'Канал'], notificationChannels, {
      options: communityOptions(notificationChannels),
      required: true,
    }),
    f.select('type', ['Событие', 'Подія'], notificationTypes, {
      options: communityOptions(notificationTypes),
      required: true,
    }),
    f.checkbox('enabled', ['Получать', 'Отримувати'], { required: true, defaultValue: true }),
    f.text('timezone', ['Часовой пояс', 'Часовий пояс'], {
      maxLength: 100,
      validate: (value: unknown, { req }: { req: PayloadRequest }) =>
        !value ||
        timezoneSchema.safeParse(value).success ||
        getAdminMessages(req.i18n.language).schema.invalidRelations,
    }),
    f.text('quietFrom', ['Не беспокоить с', 'Не турбувати з'], { minLength: 5, maxLength: 5 }),
    f.text('quietTo', ['Не беспокоить до', 'Не турбувати до'], { minLength: 5, maxLength: 5 }),
  ],
});

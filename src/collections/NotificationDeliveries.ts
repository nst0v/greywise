import { adminAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import {
  communityOptions,
  deliveryStatuses,
  notificationChannels,
} from '@/modules/schema/community-constants';
import { f } from '@/modules/schema/fields';

export const NotificationDeliveries = defineCollection({
  slug: 'notificationDeliveries',
  labels: {
    singular: { ru: 'Доставка уведомления', uk: 'Доставка сповіщення' },
    plural: { ru: 'Доставка уведомлений', uk: 'Доставка сповіщень' },
  },
  admin: { group: { ru: 'Уведомления', uk: 'Сповіщення' } },
  access: adminAccess,
  indexes: [
    { fields: ['notification', 'channel'], unique: true },
    { fields: ['user', 'localDay', 'nonTransactional', 'status'] },
  ],

  fields: [
    f.rel('user', ['Получатель', 'Отримувач'], 'users'),
    f.select('locale', ['Язык', 'Мова'], ['ru', 'uk'], { options: communityOptions(['ru', 'uk']) }),
    f.number('attempts', ['Попытки', 'Спроби'], { min: 0, defaultValue: 0 }),
    f.date('nextAttemptAt', ['Следующая попытка', 'Наступна спроба']),
    f.date('sentAt', ['Отправлено', 'Надіслано']),
    f.checkbox('nonTransactional', ['Необязательное', 'Необов’язкове']),
    f.text('localDay', ['Местный день', 'Місцевий день']),
    f.rel('notification', ['Уведомление', 'Сповіщення'], 'notifications', { required: true }),
    f.select('channel', ['Канал', 'Канал'], notificationChannels, {
      options: communityOptions(notificationChannels),
      required: true,
    }),
    f.select('status', ['Доставка', 'Доставка'], deliveryStatuses, {
      options: communityOptions(deliveryStatuses),
      required: true,
      defaultValue: 'pending',
    }),
    f.textarea('error', ['Ошибка доставки', 'Помилка доставки']),
  ],
});

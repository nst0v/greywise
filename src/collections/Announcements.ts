import { contentAccess, isStaff } from '@/access';
import { readAnnouncements } from '@/modules/community/access';
import { validateCommunityWrite } from '@/modules/community/validation';
import { defineCollection } from '@/modules/schema/collection';
import {
  communityOptions,
  announcementAudiences,
  notificationChannels,
} from '@/modules/schema/community-constants';
import { f } from '@/modules/schema/fields';

export const Announcements = defineCollection({
  slug: 'announcements',
  labels: {
    singular: { ru: 'Объявление', uk: 'Оголошення' },
    plural: { ru: 'Объявления', uk: 'Оголошення' },
  },
  admin: { group: { ru: 'Уведомления', uk: 'Сповіщення' } },
  access: { ...contentAccess, read: readAnnouncements },
  content: true,
  hooks: { beforeValidate: [validateCommunityWrite] },
  fields: [
    f.title(),
    f.rich('body', ['Текст', 'Текст'], { localized: true, required: true }),
    f.date('startsAt', ['Показывать с', 'Показувати з'], { required: true }),
    f.date('endsAt', ['Показывать до', 'Показувати до']),
    f.select('audience', ['Кому', 'Кому'], announcementAudiences, {
      options: communityOptions(announcementAudiences),
      required: true,
      defaultValue: 'all',
    }),
    f.text('city', ['Город аудитории', 'Місто аудиторії'], { maxLength: 100 }),
    f.rel('thread', ['Тема для подписчиков', 'Тема для підписників'], 'threads'),
    f.number('lastRecipientId', ['Последний получатель', 'Останній одержувач'], {
      defaultValue: 0,
      min: 0,
      admin: { readOnly: true },
      access: { create: () => false, update: () => false },
    }),
    f.date('deliveryCompletedAt', ['Рассылка завершена', 'Надсилання завершено'], {
      admin: { readOnly: true },
      access: { read: ({ req }) => isStaff(req.user), create: () => false, update: () => false },
    }),
    f.select('channels', ['Каналы', 'Канали'], notificationChannels, {
      options: communityOptions(notificationChannels),
      required: true,
      hasMany: true,
    }),
  ],
});

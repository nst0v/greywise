import { contentAccess } from '@/access';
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
    f.select('channels', ['Каналы', 'Канали'], notificationChannels, {
      options: communityOptions(notificationChannels),
      required: true,
      hasMany: true,
    }),
  ],
});

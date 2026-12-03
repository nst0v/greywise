import { adminAccess } from '@/access';
import { locales } from '@/i18n/config';
import { defineCollection } from '@/modules/schema/collection';
import {
  normalizePageViewDimensions,
  validateCommerceWrite,
} from '@/modules/schema/commerce-validation';
import { f } from '@/modules/schema/fields';

export const PageViews = defineCollection({
  slug: 'pageViews',
  labels: {
    singular: { ru: 'Просмотры за день', uk: 'Перегляди за день' },
    plural: { ru: 'Просмотры страниц', uk: 'Перегляди сторінок' },
  },
  admin: { group: { ru: 'Статистика', uk: 'Статистика' } },
  access: adminAccess,
  hooks: { beforeValidate: [normalizePageViewDimensions, validateCommerceWrite] },
  indexes: [
    {
      fields: ['date', 'path', 'locale', 'referrerHost', 'utmSource', 'utmMedium', 'utmCampaign'],
      unique: true,
    },
  ],
  fields: [
    f.date('date', ['День, UTC', 'День, UTC'], { required: true }),
    f.text('path', ['Путь страницы', 'Шлях сторінки'], { required: true }),
    f.select('locale', ['Язык', 'Мова'], locales, {
      required: true,
      options: [
        { value: 'ru', label: { ru: 'Русский', uk: 'Російська' } },
        { value: 'uk', label: { ru: 'Украинский', uk: 'Українська' } },
      ],
    }),
    f.text('referrerHost', ['Источник перехода', 'Джерело переходу'], { defaultValue: '' }),
    f.text('utmSource', ['UTM-источник', 'UTM-джерело'], { defaultValue: '' }),
    f.text('utmMedium', ['UTM-канал', 'UTM-канал'], { defaultValue: '' }),
    f.text('utmCampaign', ['UTM-кампания', 'UTM-кампанія'], { defaultValue: '' }),
    f.counter('count', ['Просмотров', 'Переглядів']),
  ],
});

import { deny, editorsOnly } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const AnalyticsDays = defineCollection({
  slug: 'analyticsDays',
  labels: {
    singular: { ru: 'День активности', uk: 'День активності' },
    plural: { ru: 'Активность по дням', uk: 'Активність за днями' },
  },
  admin: { hidden: true, group: { ru: 'Статистика', uk: 'Статистика' } },
  access: { create: deny, read: editorsOnly, update: deny, delete: deny },
  indexes: [{ fields: ['visitorHash', 'date', 'locale'], unique: true }],
  fields: [
    f.text('visitorHash', ['Анонимный ключ', 'Анонімний ключ'], { required: true }),
    f.date('date', ['День, UTC', 'День, UTC'], { required: true }),
    f.select('locale', ['Язык', 'Мова'], ['ru', 'uk'], {
      required: true,
      options: [
        { value: 'ru', label: { ru: 'Русский', uk: 'Російська' } },
        { value: 'uk', label: { ru: 'Украинский', uk: 'Українська' } },
      ],
    }),
    f.text('country', ['Страна', 'Країна'], { required: true, defaultValue: '' }),
  ],
});

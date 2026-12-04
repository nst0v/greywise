import { staffAccess } from '@/access';
import { validateCommunityWrite } from '@/modules/community/validation';
import { defineCollection } from '@/modules/schema/collection';
import {
  communityOptions,
  filterLocales,
  wordFilterCategories,
  wordFilterKinds,
  wordFilterSeverities,
} from '@/modules/schema/community-constants';
import { f } from '@/modules/schema/fields';

export const WordFilters = defineCollection({
  slug: 'wordFilters',
  labels: {
    singular: { ru: 'Фильтр слов', uk: 'Фільтр слів' },
    plural: { ru: 'Фильтры слов', uk: 'Фільтри слів' },
  },
  admin: { group: { ru: 'Безопасность', uk: 'Безпека' } },
  access: staffAccess,

  hooks: { beforeValidate: [validateCommunityWrite] },
  fields: [
    f.select('locale', ['Язык', 'Мова'], filterLocales, {
      options: communityOptions(filterLocales),
      required: true,
      defaultValue: 'any',
    }),
    f.text('pattern', ['Образец', 'Зразок'], { required: true, maxLength: 500 }),
    f.select('kind', ['Тип проверки', 'Тип перевірки'], wordFilterKinds, {
      options: communityOptions(wordFilterKinds),
      required: true,
      defaultValue: 'word',
    }),
    f.select('severity', ['Действие', 'Дія'], wordFilterSeverities, {
      options: communityOptions(wordFilterSeverities),
      required: true,
      defaultValue: 'flag',
    }),
    f.select('category', ['Категория', 'Категорія'], wordFilterCategories, {
      options: communityOptions(wordFilterCategories),
      required: true,
    }),
  ],
});

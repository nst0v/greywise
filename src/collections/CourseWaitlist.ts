import { editorAccess } from '@/access';
import { locales } from '@/i18n/config';
import { validateContentWrite } from '@/modules/content/model-validation';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const CourseWaitlist = defineCollection({
  slug: 'courseWaitlist',
  endpoints: [],
  labels: {
    singular: { ru: 'Запись в листе ожидания', uk: 'Запис у списку очікування' },
    plural: { ru: 'Листы ожидания курсов', uk: 'Списки очікування курсів' },
  },
  admin: { group: { ru: 'Курсы', uk: 'Курси' }, useAsTitle: 'id' },
  access: editorAccess,
  indexes: [{ fields: ['course', 'email'], unique: true }],
  hooks: { beforeValidate: [validateContentWrite] },
  fields: [
    f.rel('course', ['Курс', 'Курс'], 'courses', { required: true }),
    f.text('email', ['Электронная почта', 'Електронна пошта'], { required: true }),
    f.rel('userId', ['Участник', 'Учасник'], 'users'),
    f.select('locale', ['Язык', 'Мова'], locales, {
      required: true,
      defaultValue: 'ru',
      options: [
        { value: 'ru', label: { ru: 'Русский', uk: 'Російська' } },
        { value: 'uk', label: { ru: 'Украинский', uk: 'Українська' } },
      ],
    }),
  ],
});

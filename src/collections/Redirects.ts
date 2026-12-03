import { editorAccess } from '@/access';
import { locales } from '@/i18n/config';
import { validateContentWrite } from '@/modules/content/model-validation';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const Redirects = defineCollection({
  slug: 'redirects',
  labels: {
    singular: { ru: 'Перенаправление', uk: 'Перенаправлення' },
    plural: { ru: 'Перенаправления', uk: 'Перенаправлення' },
  },
  admin: { group: { ru: 'Настройки', uk: 'Налаштування' }, useAsTitle: 'id' },
  access: editorAccess,
  hooks: { beforeValidate: [validateContentWrite] },
  fields: [
    f.text('fromPath', ['Прежний путь', 'Попередній шлях'], { required: true, unique: true }),
    f.text('toPath', ['Новый путь', 'Новий шлях'], { required: true }),
    f.select('locale', ['Язык', 'Мова'], locales, {
      required: true,
      defaultValue: 'ru',
      options: [
        { value: 'ru', label: { ru: 'Русский', uk: 'Російська' } },
        { value: 'uk', label: { ru: 'Украинский', uk: 'Українська' } },
      ],
    }),
    f.number('status', ['HTTP-код', 'HTTP-код'], {
      required: true,
      min: 301,
      max: 301,
      defaultValue: 301,
    }),
  ],
});

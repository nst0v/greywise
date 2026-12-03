import { editorAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { validateCommerceWrite } from '@/modules/schema/commerce-validation';
import { f } from '@/modules/schema/fields';

export const ShortLinks = defineCollection({
  slug: 'shortLinks',
  labels: {
    singular: { ru: 'Короткая ссылка', uk: 'Коротке посилання' },
    plural: { ru: 'Короткие ссылки', uk: 'Короткі посилання' },
  },
  admin: { useAsTitle: 'slug', group: { ru: 'Статистика', uk: 'Статистика' } },
  access: editorAccess,
  hooks: { beforeValidate: [validateCommerceWrite] },
  fields: [
    f.text('slug', ['Ключ ссылки', 'Ключ посилання'], { required: true, unique: true }),
    f.text('targetPath', ['Путь назначения', 'Шлях призначення'], { required: true }),
    f.counter('clicks', ['Переходов', 'Переходів']),
  ],
});

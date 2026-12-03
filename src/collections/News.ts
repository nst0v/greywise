import { contentAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const News = defineCollection({
  slug: 'news',
  labels: { singular: { ru: 'Новость', uk: 'Новина' }, plural: { ru: 'Новости', uk: 'Новини' } },
  admin: { group: { ru: 'Журнал', uk: 'Журнал' }, useAsTitle: 'title' },
  access: contentAccess,
  content: true,
  fields: [
    f.title(),
    f.slug(),
    f.rich('body', ['Текст', 'Текст'], { localized: true, required: true }),
    f.checkbox('pinned', ['Закрепить', 'Закріпити']),
  ],
});

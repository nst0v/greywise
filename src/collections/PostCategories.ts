import { contentAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const PostCategories = defineCollection({
  slug: 'postCategories',
  labels: {
    singular: { ru: 'Рубрика', uk: 'Рубрика' },
    plural: { ru: 'Рубрики журнала', uk: 'Рубрики журналу' },
  },
  admin: { group: { ru: 'Журнал', uk: 'Журнал' }, useAsTitle: 'title' },
  access: contentAccess,
  content: true,
  fields: [f.title(), f.slug()],
});

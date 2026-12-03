import { contentAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const ProductCategories = defineCollection({
  slug: 'productCategories',
  content: true,
  labels: {
    singular: { ru: 'Категория товаров', uk: 'Категорія товарів' },
    plural: { ru: 'Категории товаров', uk: 'Категорії товарів' },
  },
  admin: { useAsTitle: 'title', group: { ru: 'Магазин', uk: 'Крамниця' } },
  access: contentAccess,
  fields: [f.title(), f.slug()],
});

import { deny, editorsOnly } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { validateCommerceWrite } from '@/modules/schema/commerce-validation';
import { f } from '@/modules/schema/fields';

export const StockAdjustments = defineCollection({
  slug: 'stockAdjustments',
  labels: {
    singular: { ru: 'Корректировка склада', uk: 'Коригування складу' },
    plural: { ru: 'Корректировки склада', uk: 'Коригування складу' },
  },
  admin: { useAsTitle: 'sku', group: { ru: 'Магазин', uk: 'Крамниця' } },
  access: { read: editorsOnly, create: deny, update: deny, delete: deny },
  hooks: { beforeValidate: [validateCommerceWrite] },
  fields: [
    f.rel('product', ['Товар', 'Товар'], 'products', { required: true }),
    f.text('sku', ['Артикул', 'Артикул'], { required: true }),
    f.number('delta', ['Изменение количества', 'Зміна кількості'], { required: true }),
    f.textarea('reason', ['Причина', 'Причина'], { required: true, maxLength: 1000 }),
    f.rel('actor', ['Кто изменил', 'Хто змінив'], 'users', { required: true }),
    f.number('beforeStock', ['До изменения', 'До зміни'], { required: true, min: 0 }),
    f.number('afterStock', ['После изменения', 'Після зміни'], { required: true, min: 0 }),
  ],
});

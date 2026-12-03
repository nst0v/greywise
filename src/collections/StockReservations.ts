import { adminAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { validateCommerceWrite } from '@/modules/schema/commerce-validation';
import { f } from '@/modules/schema/fields';

export const StockReservations = defineCollection({
  slug: 'stockReservations',
  labels: {
    singular: { ru: 'Резерв товара', uk: 'Резерв товару' },
    plural: { ru: 'Резервы товаров', uk: 'Резерви товарів' },
  },
  admin: { useAsTitle: 'sku', group: { ru: 'Магазин', uk: 'Крамниця' } },
  access: adminAccess,
  indexes: [{ fields: ['sku', 'expiresAt'] }],
  hooks: { beforeValidate: [validateCommerceWrite] },
  fields: [
    f.text('sku', ['Артикул', 'Артикул'], { required: true }),
    f.rel('cart', ['Корзина', 'Кошик'], 'carts', { required: true }),
    f.number('qty', ['Количество', 'Кількість'], { required: true, min: 1 }),
    f.date('expiresAt', ['Резерв до', 'Резерв до'], { required: true }),
  ],
});

import { deny, editorsOnly } from '@/access';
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
  access: { read: editorsOnly, create: deny, update: deny, delete: deny },
  indexes: [{ fields: ['sku', 'expiresAt'] }],
  hooks: { beforeValidate: [validateCommerceWrite] },
  fields: [
    f.text('sku', ['Артикул', 'Артикул'], { required: true }),
    f.rel('cart', ['Корзина', 'Кошик'], 'carts', { required: true }),
    f.rel('order', ['Заказ', 'Замовлення'], 'orders'),
    f.select('state', ['Состояние', 'Стан'], ['active', 'consumed', 'released'], {
      defaultValue: 'active',
      options: [
        { value: 'active', label: { ru: 'Активен', uk: 'Чинний' } },
        { value: 'consumed', label: { ru: 'Выкуплен', uk: 'Викуплено' } },
        { value: 'released', label: { ru: 'Освобождён', uk: 'Звільнено' } },
      ],
    }),
    f.number('qty', ['Количество', 'Кількість'], { required: true, min: 1 }),
    f.date('expiresAt', ['Резерв до', 'Резерв до'], { required: true }),
  ],
});

import { ownerAccess } from '@/access';
import { currencies } from '@/i18n/config';
import { defineCollection } from '@/modules/schema/collection';
import { commerceOptions } from '@/modules/schema/commerce-constants';
import { validateCommerceWrite } from '@/modules/schema/commerce-validation';
import { f } from '@/modules/schema/fields';

export const Carts = defineCollection({
  slug: 'carts',
  labels: { singular: { ru: 'Корзина', uk: 'Кошик' }, plural: { ru: 'Корзины', uk: 'Кошики' } },
  admin: { group: { ru: 'Магазин', uk: 'Крамниця' } },
  access: ownerAccess('user'),
  hooks: { beforeValidate: [validateCommerceWrite] },
  fields: [
    f.rel('user', ['Участник', 'Учасник'], 'users'),
    f.text('token', ['Токен корзины', 'Токен кошика'], {
      required: true,
      unique: true,
      admin: { hidden: true },
    }),
    f.select('currency', ['Валюта', 'Валюта'], currencies, {
      required: true,
      options: commerceOptions(currencies),
    }),
    f.array(
      'items',
      ['Товары', 'Товари'],
      [
        f.rel('product', ['Товар', 'Товар'], 'products', { required: true }),
        f.text('sku', ['Артикул варианта', 'Артикул варіанта'], { required: true }),
        f.number('unitPrice', ['Цена при добавлении', 'Ціна під час додавання'], { min: 0 }),
        f.number('qty', ['Количество', 'Кількість'], { required: true, min: 1 }),
      ],
    ),
  ],
});

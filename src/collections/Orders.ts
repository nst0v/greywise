import { ownerAccess } from '@/access';
import { currencies } from '@/i18n/config';
import { defineCollection } from '@/modules/schema/collection';
import {
  commerceOptions,
  orderStatuses,
  shippingMethods,
} from '@/modules/schema/commerce-constants';
import { validateCommerceWrite } from '@/modules/schema/commerce-validation';
import { f } from '@/modules/schema/fields';

export const Orders = defineCollection({
  slug: 'orders',
  labels: {
    singular: { ru: 'Заказ', uk: 'Замовлення' },
    plural: { ru: 'Заказы', uk: 'Замовлення' },
  },
  admin: { useAsTitle: 'number', group: { ru: 'Магазин', uk: 'Крамниця' } },
  access: ownerAccess('user'),
  hooks: { beforeValidate: [validateCommerceWrite] },
  fields: [
    f.rel('user', ['Участник', 'Учасник'], 'users', { required: true }),
    f.text('number', ['Номер заказа', 'Номер замовлення'], { required: true, unique: true }),
    f.select('status', ['Статус', 'Статус'], orderStatuses, {
      required: true,
      defaultValue: 'pending',
      options: commerceOptions(orderStatuses),
    }),
    f.select('currency', ['Валюта', 'Валюта'], currencies, {
      required: true,
      options: commerceOptions(currencies),
    }),
    f.number('subtotal', ['Стоимость товаров', 'Вартість товарів'], { required: true, min: 0 }),
    f.number('discount', ['Скидка', 'Знижка'], { required: true, min: 0, defaultValue: 0 }),
    f.number('shippingCost', ['Стоимость доставки', 'Вартість доставлення'], {
      required: true,
      min: 0,
      defaultValue: 0,
    }),
    f.number('total', ['Итого', 'Разом'], { required: true, min: 0 }),
    f.select('shippingMethod', ['Способ доставки', 'Спосіб доставлення'], shippingMethods, {
      required: true,
      options: commerceOptions(shippingMethods),
    }),
    f.json('address', ['Адрес доставки', 'Адреса доставлення']),
    f.textarea('comment', ['Комментарий', 'Коментар'], { maxLength: 2000 }),
    f.array(
      'items',
      ['Состав заказа', 'Вміст замовлення'],
      [
        f.text('sku', ['Артикул варианта', 'Артикул варіанта'], { required: true }),
        f.text('titleSnapshot', ['Название при покупке', 'Назва на час купівлі'], {
          required: true,
        }),
        f.number('price', ['Цена за единицу', 'Ціна за одиницю'], { required: true, min: 0 }),
        f.number('qty', ['Количество', 'Кількість'], { required: true, min: 1 }),
      ],
      { required: true, minRows: 1 },
    ),
  ],
});

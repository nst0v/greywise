import { isEditor, ownerAccess } from '@/access';
import { currencies } from '@/i18n/config';
import { defineCollection } from '@/modules/schema/collection';
import {
  commerceOptions,
  orderStatuses,
  shippingMethods,
} from '@/modules/schema/commerce-constants';
import { validateCommerceWrite } from '@/modules/schema/commerce-validation';
import { f } from '@/modules/schema/fields';
import { protectOrderUpdate } from '@/modules/shop/admin-guards';

export const Orders = defineCollection({
  slug: 'orders',
  labels: {
    singular: { ru: 'Заказ', uk: 'Замовлення' },
    plural: { ru: 'Заказы', uk: 'Замовлення' },
  },
  admin: { useAsTitle: 'number', group: { ru: 'Магазин', uk: 'Крамниця' } },
  access: {
    ...ownerAccess('user'),
    read: (args) => isEditor(args.req.user) || ownerAccess('user').read?.(args) || false,
  },
  hooks: { beforeValidate: [validateCommerceWrite], beforeChange: [protectOrderUpdate] },
  fields: [
    f.rel('user', ['Участник', 'Учасник'], 'users', { required: true }),
    f.rel('cart', ['Корзина', 'Кошик'], 'carts'),
    f.select('locale', ['Язык', 'Мова'], ['ru', 'uk'], {
      defaultValue: 'ru',
      options: [
        { value: 'ru', label: { ru: 'Русский', uk: 'Російська' } },
        { value: 'uk', label: { ru: 'Украинский', uk: 'Українська' } },
      ],
    }),
    f.json('contact', ['Контакт для доставки', 'Контакт для доставлення']),
    f.rel('promo', ['Промокод', 'Промокод'], 'promoCodes'),
    f.date('reservationExpiresAt', ['Резерв до', 'Резерв до']),
    f.text('trackingNumber', ['Номер отправления', 'Номер відправлення']),
    f.checkbox('stockSettled', ['Склад списан', 'Товар списано'], {
      defaultValue: false,
      admin: { readOnly: true },
    }),
    f.array(
      'timeline',
      ['История заказа', 'Історія замовлення'],
      [
        f.text('status', ['Статус', 'Стан'], { required: true }),
        f.date('at', ['Время', 'Час'], { required: true }),
      ],
      { admin: { readOnly: true } },
    ),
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

import { contentAccess, isStaff } from '@/access';
import { currencies } from '@/i18n/config';
import { defineCollection } from '@/modules/schema/collection';
import { readProducts } from '@/modules/schema/commerce-access';
import { commerceOptions } from '@/modules/schema/commerce-constants';
import { validateCommerceWrite } from '@/modules/schema/commerce-validation';
import { f } from '@/modules/schema/fields';
import { preserveProductInventory } from '@/modules/shop/admin-guards';

export const Products = defineCollection({
  slug: 'products',
  content: true,
  labels: { singular: { ru: 'Товар', uk: 'Товар' }, plural: { ru: 'Товары', uk: 'Товари' } },
  admin: { useAsTitle: 'title', group: { ru: 'Магазин', uk: 'Крамниця' } },
  access: { ...contentAccess, read: readProducts },
  hooks: { beforeValidate: [validateCommerceWrite], beforeChange: [preserveProductInventory] },
  fields: [
    f.rel('category', ['Категория', 'Категорія'], 'productCategories', { required: true }),
    f.title(),
    f.slug(),
    f.rich('description', ['Описание', 'Опис'], { localized: true }),
    f.textarea('sizeGuide', ['Таблица размеров', 'Таблиця розмірів'], { localized: true }),
    f.textarea('shippingInfo', ['О доставке', 'Про доставлення'], { localized: true }),
    f.number('maxPerPerson', ['Лимит на человека', 'Ліміт для однієї людини'], {
      min: 1,
      defaultValue: 5,
    }),
    f.rel('images', ['Фотографии', 'Світлини'], 'media', { hasMany: true }),
    f.checkbox('isActive', ['Доступен', 'Доступний'], { defaultValue: false }),
    f.checkbox('isDrop', ['Лимитированный выпуск', 'Обмежений випуск'], { defaultValue: false }),
    f.date('dropAt', ['Начало продаж', 'Початок продажу']),
    f.checkbox('isPreorder', ['Предзаказ', 'Передзамовлення'], { defaultValue: false }),
    f.number('vipEarlyAccessMinutes', ['Ранний доступ VIP, минут', 'Ранній доступ VIP, хвилин'], {
      min: 0,
      defaultValue: 0,
    }),
    f.array(
      'prices',
      ['Цены', 'Ціни'],
      [
        f.select('currency', ['Валюта', 'Валюта'], currencies, {
          required: true,
          options: commerceOptions(currencies),
        }),
        f.number('amount', ['Цена', 'Ціна'], { required: true, min: 0 }),
        f.number('vipAmount', ['Цена для VIP', 'Ціна для VIP'], { min: 0 }),
      ],
      { required: true, minRows: 1 },
    ),
    f.array(
      'variants',
      ['Варианты', 'Варіанти'],
      [
        f.text('sku', ['Артикул', 'Артикул'], { required: true, unique: true }),
        f.text('size', ['Размер', 'Розмір']),
        f.text('color', ['Цвет', 'Колір'], { localized: true }),
        f.number('maxPerOrder', ['Лимит в заказе', 'Ліміт у замовленні'], {
          min: 1,
          defaultValue: 5,
        }),
        f.array(
          'options',
          ['Параметры', 'Параметри'],
          [
            f.text('name', ['Название', 'Назва'], { required: true, localized: true }),
            f.text('value', ['Значение', 'Значення'], { required: true, localized: true }),
          ],
        ),
        f.number('stock', ['Остаток', 'Залишок'], {
          min: 0,
          required: true,
          defaultValue: 0,
          access: { read: ({ req }) => isStaff(req.user) },
          admin: { readOnly: true },
        }),
        f.number('reserved', ['Зарезервировано', 'Зарезервовано'], {
          min: 0,
          required: true,
          defaultValue: 0,
          access: { read: ({ req }) => isStaff(req.user) },
          admin: { readOnly: true },
        }),
      ],
      { required: true, minRows: 1 },
    ),
  ],
});

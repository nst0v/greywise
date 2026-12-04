import { deny, editorsOnly } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const ShopInterests = defineCollection({
  slug: 'shopInterests',
  labels: {
    singular: { ru: 'Ожидание товара', uk: 'Очікування товару' },
    plural: { ru: 'Ожидают товары', uk: 'Очікують товари' },
  },
  admin: { group: { ru: 'Магазин', uk: 'Крамниця' }, useAsTitle: 'email' },
  access: { read: editorsOnly, create: deny, update: deny, delete: deny },
  indexes: [{ fields: ['product', 'kind', 'notifiedAt'] }],
  fields: [
    f.rel('product', ['Товар', 'Товар'], 'products', { required: true }),
    f.text('sku', ['Артикул', 'Артикул']),
    f.rel('user', ['Участник', 'Учасник'], 'users'),
    { type: 'email', name: 'email', label: { ru: 'Почта', uk: 'Пошта' }, index: true },
    f.text('telegramId', ['Telegram ID', 'Telegram ID']),
    f.text('key', ['Ключ уведомления', 'Ключ сповіщення'], {
      required: true,
      unique: true,
      admin: { hidden: true },
    }),
    f.select('locale', ['Язык', 'Мова'], ['ru', 'uk'], {
      required: true,
      options: [
        { value: 'ru', label: { ru: 'Русский', uk: 'Російська' } },
        { value: 'uk', label: { ru: 'Украинский', uk: 'Українська' } },
      ],
    }),
    f.select('kind', ['Повод', 'Привід'], ['drop', 'restock', 'showcase'], {
      required: true,
      options: [
        { value: 'drop', label: { ru: 'Начало продаж', uk: 'Початок продажу' } },
        { value: 'restock', label: { ru: 'Возвращение в наличие', uk: 'Повернення в продаж' } },
        { value: 'showcase', label: { ru: 'Открытие магазина', uk: 'Відкриття крамниці' } },
      ],
    }),
    f.date('notifiedAt', ['Уведомление отправлено', 'Сповіщення надіслано']),
  ],
});

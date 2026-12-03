import { isAdmin, ownerAccess } from '@/access';
import { currencies } from '@/i18n/config';
import { defineCollection } from '@/modules/schema/collection';
import {
  commerceOptions,
  paymentProviders,
  paymentStatuses,
} from '@/modules/schema/commerce-constants';
import { validateCommerceWrite } from '@/modules/schema/commerce-validation';
import { f } from '@/modules/schema/fields';

export const Payments = defineCollection({
  slug: 'payments',
  labels: { singular: { ru: 'Платёж', uk: 'Платіж' }, plural: { ru: 'Платежи', uk: 'Платежі' } },
  admin: {
    useAsTitle: 'idempotencyKey',
    group: { ru: 'Подписки и платежи', uk: 'Підписки та платежі' },
  },
  access: ownerAccess('user'),
  indexes: [{ fields: ['provider', 'providerPaymentId'], unique: true }],
  hooks: { beforeValidate: [validateCommerceWrite] },
  fields: [
    f.rel('user', ['Участник', 'Учасник'], 'users', { required: true }),
    f.rel('subscription', ['Подписка', 'Підписка'], 'subscriptions'),
    f.rel('order', ['Заказ', 'Замовлення'], 'orders'),
    f.rel('course', ['Курс', 'Курс'], 'courses'),
    f.text('intentKey', ['Покупка', 'Купівля']),
    f.text('checkoutUrl', ['Ссылка на оплату', 'Посилання на оплату']),
    f.date('expiresAt', ['Оплатить до', 'Сплатити до']),
    f.select('provider', ['Провайдер', 'Провайдер'], paymentProviders, {
      required: true,
      defaultValue: 'fake',
      options: commerceOptions(paymentProviders),
    }),
    f.text('providerPaymentId', ['Платёж у провайдера', 'Платіж у провайдера']),
    f.text('idempotencyKey', ['Ключ идемпотентности', 'Ключ ідемпотентності'], {
      required: true,
      unique: true,
    }),
    f.select('status', ['Статус', 'Статус'], paymentStatuses, {
      required: true,
      defaultValue: 'pending',
      options: commerceOptions(paymentStatuses),
    }),
    f.number('amount', ['Сумма', 'Сума'], { required: true, min: 0 }),
    f.select('currency', ['Валюта', 'Валюта'], currencies, {
      required: true,
      options: commerceOptions(currencies),
    }),
    f.json('payload', ['Данные провайдера', 'Дані провайдера'], {
      access: { read: ({ req }) => isAdmin(req.user) },
    }),
    f.date('paidAt', ['Время оплаты', 'Час оплати']),
  ],
});

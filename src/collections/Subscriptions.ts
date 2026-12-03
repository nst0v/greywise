import { ownerAccess } from '@/access';
import { currencies } from '@/i18n/config';
import { defineCollection } from '@/modules/schema/collection';
import {
  commerceOptions,
  paymentProviders,
  subscriptionStatuses,
} from '@/modules/schema/commerce-constants';
import { validateCommerceWrite } from '@/modules/schema/commerce-validation';
import { f } from '@/modules/schema/fields';

export const Subscriptions = defineCollection({
  slug: 'subscriptions',
  labels: {
    singular: { ru: 'Подписка', uk: 'Підписка' },
    plural: { ru: 'Подписки', uk: 'Підписки' },
  },
  admin: { group: { ru: 'Подписки и платежи', uk: 'Підписки та платежі' } },
  access: ownerAccess('user'),
  indexes: [{ fields: ['provider', 'providerSubscriptionId'], unique: true }],
  hooks: { beforeValidate: [validateCommerceWrite] },
  fields: [
    f.rel('user', ['Участник', 'Учасник'], 'users', { required: true }),
    f.rel('plan', ['План', 'План'], 'plans', { required: true }),
    f.select('status', ['Статус', 'Статус'], subscriptionStatuses, {
      required: true,
      defaultValue: 'pending',
      options: commerceOptions(subscriptionStatuses),
    }),
    f.select('provider', ['Провайдер', 'Провайдер'], paymentProviders, {
      required: true,
      defaultValue: 'fake',
      options: commerceOptions(paymentProviders),
    }),
    f.text('providerSubscriptionId', ['Подписка у провайдера', 'Підписка у провайдера']),
    f.date('currentPeriodStart', ['Начало периода', 'Початок періоду']),
    f.date('currentPeriodEnd', ['Конец периода', 'Кінець періоду']),
    f.checkbox('cancelAtPeriodEnd', ['Отменить в конце периода', 'Скасувати наприкінці періоду'], {
      defaultValue: false,
    }),
    f.date('canceledAt', ['Время отмены', 'Час скасування']),
    f.date('graceEndsAt', ['Конец отсрочки', 'Кінець відстрочки']),
    f.select('currency', ['Валюта', 'Валюта'], currencies, {
      required: true,
      options: commerceOptions(currencies),
    }),
    f.number('amount', ['Сумма', 'Сума'], { required: true, min: 0 }),
  ],
});

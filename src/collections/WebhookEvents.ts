import { adminAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import {
  commerceOptions,
  paymentProviders,
  webhookStatuses,
} from '@/modules/schema/commerce-constants';
import { validateCommerceWrite } from '@/modules/schema/commerce-validation';
import { f } from '@/modules/schema/fields';

export const WebhookEvents = defineCollection({
  slug: 'webhookEvents',
  labels: {
    singular: { ru: 'Событие провайдера', uk: 'Подія провайдера' },
    plural: { ru: 'События провайдеров', uk: 'Події провайдерів' },
  },
  admin: { useAsTitle: 'eventId', group: { ru: 'Подписки и платежи', uk: 'Підписки та платежі' } },
  endpoints: [],
  access: adminAccess,
  indexes: [{ fields: ['provider', 'eventId'], unique: true }],
  hooks: { beforeValidate: [validateCommerceWrite] },
  fields: [
    f.select('provider', ['Провайдер', 'Провайдер'], paymentProviders, {
      required: true,
      options: commerceOptions(paymentProviders),
    }),
    f.text('eventId', ['Идентификатор события', 'Ідентифікатор події'], { required: true }),
    f.json('payload', ['Данные события', 'Дані події'], { required: true }),
    f.json('normalizedEvent', ['Проверенное событие', 'Перевірена подія']),
    f.textarea('lastError', ['Ошибка обработки', 'Помилка обробки']),
    f.date('processedAt', ['Обработано в', 'Оброблено о']),
    f.select('status', ['Статус', 'Статус'], webhookStatuses, {
      required: true,
      defaultValue: 'pending',
      options: commerceOptions(webhookStatuses),
    }),
    f.number('attempts', ['Попыток', 'Спроб'], { defaultValue: 0, min: 0 }),
  ],
});

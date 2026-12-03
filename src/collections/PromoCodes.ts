import { adminAccess } from '@/access';
import { currencies } from '@/i18n/config';
import { defineCollection } from '@/modules/schema/collection';
import { commerceOptions, promoTypes } from '@/modules/schema/commerce-constants';
import { validateCommerceWrite } from '@/modules/schema/commerce-validation';
import { f } from '@/modules/schema/fields';

export const PromoCodes = defineCollection({
  slug: 'promoCodes',
  labels: {
    singular: { ru: 'Промокод', uk: 'Промокод' },
    plural: { ru: 'Промокоды', uk: 'Промокоди' },
  },
  admin: { useAsTitle: 'code', group: { ru: 'Подписки и платежи', uk: 'Підписки та платежі' } },
  endpoints: [],
  access: adminAccess,
  hooks: { beforeValidate: [validateCommerceWrite] },
  fields: [
    f.text('code', ['Код', 'Код'], { required: true, unique: true }),
    f.select('type', ['Тип скидки', 'Тип знижки'], promoTypes, {
      required: true,
      options: commerceOptions(promoTypes),
    }),
    f.number('value', ['Размер скидки', 'Розмір знижки'], { required: true, min: 0 }),
    f.select('currency', ['Валюта суммы скидки', 'Валюта суми знижки'], currencies, {
      options: commerceOptions(currencies),
    }),
    f.number('maxUses', ['Лимит использований', 'Ліміт використань'], { min: 1 }),
    f.counter('usedCount', ['Использований', 'Використань']),
    f.date('startsAt', ['Действует с', 'Діє з']),
    f.date('endsAt', ['Действует до', 'Діє до']),
    f.rel('plan', ['План', 'План'], 'plans'),
  ],
});

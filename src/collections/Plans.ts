import { editorAccess } from '@/access';
import { currencies } from '@/i18n/config';
import { protectReferencedPlan } from '@/modules/identity/subscriptions';
import { defineCollection } from '@/modules/schema/collection';
import { readPlans } from '@/modules/schema/commerce-access';
import { billingIntervals, commerceOptions } from '@/modules/schema/commerce-constants';
import { validateCommerceWrite } from '@/modules/schema/commerce-validation';
import { f } from '@/modules/schema/fields';

export const Plans = defineCollection({
  slug: 'plans',
  endpoints: [],
  labels: {
    singular: { ru: 'План подписки', uk: 'План підписки' },
    plural: { ru: 'Планы подписки', uk: 'Плани підписки' },
  },
  admin: { useAsTitle: 'name', group: { ru: 'Подписки и платежи', uk: 'Підписки та платежі' } },
  access: { ...editorAccess, read: readPlans },
  hooks: { beforeValidate: [validateCommerceWrite], beforeDelete: [protectReferencedPlan] },
  fields: [
    f.text('code', ['Код', 'Код'], { required: true, unique: true }),
    f.text('name', ['Название', 'Назва'], { required: true, localized: true }),
    f.text('tagline', ['Короткое описание', 'Короткий опис'], { localized: true }),
    f.array(
      'perks',
      ['Что входит', 'Що входить'],
      [f.text('text', ['Преимущество', 'Перевага'], { required: true, localized: true })],
    ),
    f.number('level', ['Уровень доступа', 'Рівень доступу'], { required: true, min: 0 }),
    f.number('sort', ['Порядок', 'Порядок'], { defaultValue: 0, min: 0 }),
    f.checkbox('isActive', ['Доступен', 'Доступний'], { defaultValue: false }),
    f.array(
      'prices',
      ['Цены', 'Ціни'],
      [
        f.select('currency', ['Валюта', 'Валюта'], currencies, {
          required: true,
          options: commerceOptions(currencies),
        }),
        f.select('interval', ['Период', 'Період'], billingIntervals, {
          required: true,
          options: commerceOptions(billingIntervals),
        }),
        f.number('amount', ['Сумма в минимальных единицах', 'Сума в найменших одиницях'], {
          required: true,
          min: 0,
        }),
      ],
      { required: true, minRows: 1 },
    ),
  ],
});

import { ownerAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { validateCommerceWrite } from '@/modules/schema/commerce-validation';
import { f } from '@/modules/schema/fields';

export const GiftSubscriptions = defineCollection({
  slug: 'giftSubscriptions',
  labels: {
    singular: { ru: 'Подарочная подписка', uk: 'Подарункова підписка' },
    plural: { ru: 'Подарочные подписки', uk: 'Подарункові підписки' },
  },
  admin: { useAsTitle: 'code', group: { ru: 'Подписки и платежи', uk: 'Підписки та платежі' } },
  access: ownerAccess('buyer'),
  hooks: { beforeValidate: [validateCommerceWrite] },
  fields: [
    f.text('code', ['Код подарка', 'Код подарунка'], { required: true, unique: true }),
    f.rel('payment', ['Оплата', 'Оплата'], 'payments', { unique: true }),
    f.rel('subscription', ['Активированная подписка', 'Активована підписка'], 'subscriptions'),
    f.checkbox('revoked', ['Возвращён', 'Повернено'], { defaultValue: false }),
    f.rel('plan', ['План', 'План'], 'plans', { required: true }),
    f.number('months', ['Месяцев', 'Місяців'], { required: true, min: 1 }),
    f.rel('buyer', ['Кто подарил', 'Хто подарував'], 'users', { required: true }),
    f.rel('redeemedBy', ['Кто активировал', 'Хто активував'], 'users'),
    f.date('redeemedAt', ['Время активации', 'Час активації']),
  ],
});

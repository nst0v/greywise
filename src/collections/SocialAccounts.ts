import { ownerAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const SocialAccounts = defineCollection({
  slug: 'socialAccounts',
  labels: {
    singular: { ru: 'Внешний аккаунт', uk: 'Зовнішній акаунт' },
    plural: { ru: 'Внешние аккаунты', uk: 'Зовнішні акаунти' },
  },
  admin: { group: { ru: 'Участники', uk: 'Учасники' } },
  access: ownerAccess('user'),
  indexes: [{ fields: ['provider', 'providerId'], unique: true }],
  fields: [
    f.rel('user', ['Участник', 'Учасник'], 'users', { required: true }),
    f.select('provider', ['Сервис', 'Сервіс'], ['telegram', 'google', 'vk'], {
      required: true,
      options: [
        { value: 'telegram', label: { ru: 'Telegram', uk: 'Telegram' } },
        { value: 'google', label: { ru: 'Google', uk: 'Google' } },
        { value: 'vk', label: { ru: 'VK', uk: 'VK' } },
      ],
    }),
    f.text('providerId', ['ID в сервисе', 'ID у сервісі'], { required: true }),
  ],
});

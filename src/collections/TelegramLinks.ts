import { ownerAccess } from '@/access';
import { adminCommunityField } from '@/modules/community/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const TelegramLinks = defineCollection({
  slug: 'telegramLinks',
  labels: {
    singular: { ru: 'Связь с Telegram', uk: 'Зв’язок із Telegram' },
    plural: { ru: 'Связи с Telegram', uk: 'Зв’язки з Telegram' },
  },
  admin: { group: { ru: 'Уведомления', uk: 'Сповіщення' } },
  access: ownerAccess('user'),

  fields: [
    f.rel('user', ['Пользователь', 'Користувач'], 'users', { required: true, unique: true }),
    f.text('chatId', ['Чат', 'Чат'], { required: true, unique: true }),
    f.date('linkedAt', ['Привязан', 'Прив’язано']),
    f.checkbox('enabled', ['Доставка включена', 'Доставку увімкнено'], {
      required: true,
      defaultValue: false,
      access: adminCommunityField,
    }),
    f.text('tokenHash', ['Хеш токена', 'Хеш токена'], {
      unique: true,
      access: adminCommunityField,
    }),
    f.date('tokenExpiresAt', ['Токен действует до', 'Токен діє до'], {
      access: adminCommunityField,
    }),
  ],
});

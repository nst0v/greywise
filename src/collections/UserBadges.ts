import { ownerAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const UserBadges = defineCollection({
  slug: 'userBadges',
  labels: {
    singular: { ru: 'Полученный значок', uk: 'Отримана відзнака' },
    plural: { ru: 'Полученные значки', uk: 'Отримані відзнаки' },
  },
  admin: { group: { ru: 'Значки и опыт', uk: 'Відзнаки й досвід' } },
  access: ownerAccess('user'),
  indexes: [{ fields: ['badge', 'user'], unique: true }],
  fields: [
    f.rel('badge', ['Значок', 'Відзнака'], 'badges', { required: true }),
    f.rel('user', ['Пользователь', 'Користувач'], 'users', { required: true }),
    f.date('awardedAt', ['Получен', 'Отримано'], { required: true }),
    f.rel('awardedBy', ['Кто выдал', 'Хто надав'], 'users'),
    f.number('pinnedPosition', ['Место в профиле', 'Місце в профілі'], { min: 0, max: 9 }),
  ],
});

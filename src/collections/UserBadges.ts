import { isEditor, isOwner, ownerAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const UserBadges = defineCollection({
  slug: 'userBadges',
  labels: {
    singular: { ru: 'Полученный значок', uk: 'Отримана відзнака' },
    plural: { ru: 'Полученные значки', uk: 'Отримані відзнаки' },
  },
  admin: { group: { ru: 'Значки и опыт', uk: 'Відзнаки й досвід' } },
  endpoints: [],
  access: {
    ...ownerAccess('user'),
    create: () => false,
    read: ({ req }) =>
      isEditor(req.user) ||
      (isOwner(req.user, req.user?.id) && req.user ? { user: { equals: req.user.id } } : false),
    delete: () => false,
  },
  indexes: [{ fields: ['badge', 'user'], unique: true }],
  fields: [
    f.rel('badge', ['Значок', 'Відзнака'], 'badges', { required: true }),
    f.rel('user', ['Пользователь', 'Користувач'], 'users', { required: true }),
    f.date('awardedAt', ['Получен', 'Отримано'], { required: true }),
    f.rel('awardedBy', ['Кто выдал', 'Хто надав'], 'users'),
    f.number('pinnedPosition', ['Место в профиле', 'Місце в профілі'], { min: 0, max: 2 }),
    f.date('revokedAt', ['Отозвано', 'Відкликано']),
    f.date('notifiedAt', ['Показано владельцу', 'Показано власнику']),
    f.text('sourceKey', ['Источник награды', 'Джерело відзнаки']),
  ],
});

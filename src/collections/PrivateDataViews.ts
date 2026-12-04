import { adminOnly, isStaff } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const PrivateDataViews = defineCollection({
  slug: 'privateDataViews',
  labels: {
    singular: { ru: 'Просмотр закрытых данных', uk: 'Перегляд закритих даних' },
    plural: { ru: 'Просмотры закрытых данных', uk: 'Перегляди закритих даних' },
  },
  admin: { group: { ru: 'Безопасность', uk: 'Безпека' } },
  access: {
    read: adminOnly,
    create: ({ req }) => isStaff(req.user) && req.context.safetyMutation === true,
    update: () => false,
    delete: () => false,
  },
  fields: [
    f.rel('moderator', ['Модератор', 'Модератор'], 'users', { required: true }),
    f.rel('targetUser', ['Участник', 'Учасник'], 'users', { required: true }),
    f.text('purpose', ['Причина просмотра', 'Мета перегляду'], { required: true, maxLength: 120 }),
  ],
});

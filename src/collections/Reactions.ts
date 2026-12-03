import { ownerAccess } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import {
  communityOptions,
  communityTargets,
  reactionTypes,
} from '@/modules/schema/community-constants';
import { f } from '@/modules/schema/fields';

export const Reactions = defineCollection({
  slug: 'reactions',
  labels: { singular: { ru: 'Реакция', uk: 'Реакція' }, plural: { ru: 'Реакции', uk: 'Реакції' } },
  admin: { group: { ru: 'Сообщество', uk: 'Спільнота' } },
  access: ownerAccess('user'),
  indexes: [{ fields: ['user', 'targetCollection', 'targetId', 'type'], unique: true }],
  fields: [
    f.rel('user', ['Пользователь', 'Користувач'], 'users', { required: true }),
    f.select('targetCollection', ['Раздел', 'Розділ'], communityTargets, {
      options: communityOptions(communityTargets),
      required: true,
    }),
    f.number('targetId', ['Запись', 'Запис'], { required: true, min: 1 }),
    f.select('type', ['Реакция', 'Реакція'], reactionTypes, {
      options: communityOptions(reactionTypes),
      required: true,
    }),
  ],
});

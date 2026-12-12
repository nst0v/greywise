import { deny, isEditor, isOwner } from '@/access';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

import type { CollectionConfig } from 'payload';

export function questionRelation(
  slug: 'questionLikes' | 'questionFollows' | 'questionBookmarks',
  labels: NonNullable<CollectionConfig['labels']>,
) {
  return defineCollection({
    slug,
    labels,
    admin: { hidden: true, group: { ru: 'Сообщество', uk: 'Спільнота' } },
    access: {
      create: ({ req, data }) =>
        req.context.questionMutation === true &&
        isOwner(req.user, data?.user) &&
        (slug !== 'questionBookmarks' || isEditor(req.user)),
      read: ({ req }) => (req.user ? { user: { equals: req.user.id } } : false),
      update: deny,
      delete: ({ req }) =>
        req.user && req.context.questionMutation === true
          ? { user: { equals: req.user.id } }
          : false,
    },
    indexes: [{ fields: ['question', 'user'], unique: true }],
    fields: [
      f.rel('question', ['Вопрос', 'Запитання'], 'fanQuestions', { required: true }),
      f.rel('user', ['Участник', 'Учасник'], 'users', { required: true }),
    ],
  });
}

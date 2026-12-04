import { isAdmin } from '@/access';
import { protectedCommunityField, readForumPosts } from '@/modules/community/access';
import { validateCommunityWrite } from '@/modules/community/validation';
import { moderationFields } from '@/modules/moderation/fields';
import { checkCommunityContent } from '@/modules/moderation/hooks';
import { defineCollection } from '@/modules/schema/collection';
import { communityOptions, forumPostStatuses } from '@/modules/schema/community-constants';
import { f } from '@/modules/schema/fields';

export const PostsForum = defineCollection({
  slug: 'posts_forum',
  labels: {
    singular: { ru: 'Ответ в теме', uk: 'Відповідь у темі' },
    plural: { ru: 'Ответы в темах', uk: 'Відповіді в темах' },
  },
  admin: { group: { ru: 'Сообщество', uk: 'Спільнота' } },
  access: {
    read: readForumPosts,
    create: ({ req }) =>
      isAdmin(req.user) ||
      (Boolean(req.user) &&
        (req.context?.contentDiscussion === true || req.context?.forumMutation === true)),
    update: ({ req }) =>
      isAdmin(req.user) || (Boolean(req.user) && req.context?.forumMutation === true),
    delete: ({ req }) => isAdmin(req.user),
  },

  hooks: { beforeValidate: [validateCommunityWrite], beforeChange: [checkCommunityContent] },
  fields: [
    ...moderationFields,
    f.rel('thread', ['Тема', 'Тема'], 'threads', { required: true }),
    f.rel('author', ['Автор', 'Автор'], 'users', { required: true }),
    f.rel('parent', ['Ответ на сообщение', 'Відповідь на повідомлення'], 'posts_forum'),
    f.number('depth', ['Глубина ответа', 'Глибина відповіді'], {
      required: true,
      min: 0,
      max: 3,
      defaultValue: 0,
    }),
    f.rich('body', ['Текст', 'Текст'], { required: true }),
    f.textarea('markdown', ['Исходный текст', 'Початковий текст'], { maxLength: 5000 }),
    f.rel('images', ['Фотографии', 'Світлини'], 'privateMedia', { hasMany: true, maxRows: 4 }),
    f.textarea('quote', ['Цитата', 'Цитата'], { maxLength: 5000 }),
    f.rel('quotedPost', ['Цитируемый ответ', 'Цитована відповідь'], 'posts_forum'),
    f.select('status', ['Видимость', 'Видимість'], forumPostStatuses, {
      options: communityOptions(forumPostStatuses),
      required: true,
      defaultValue: 'pending',
      access: protectedCommunityField,
    }),
    f.counter('reactionsCount', ['Реакции', 'Реакції']),
    f.date('editedAt', ['Изменён', 'Змінений']),
    f.date('deletedAt', ['Удалён', 'Видалений'], { access: protectedCommunityField }),
  ],
});

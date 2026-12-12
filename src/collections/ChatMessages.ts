import { deny, isOwner, isStaff } from '@/access';
import { chatVisibility } from '@/modules/chat/access';
import { canWriteForum } from '@/modules/forum/policy';
import { moderationFields } from '@/modules/moderation/fields';
import { defineCollection } from '@/modules/schema/collection';
import { communityOptions, forumPostStatuses } from '@/modules/schema/community-constants';
import { f } from '@/modules/schema/fields';

export const ChatMessages = defineCollection({
  slug: 'chatMessages',
  labels: {
    singular: { ru: 'Сообщение чата', uk: 'Репліка в чаті' },
    plural: { ru: 'Сообщения чата', uk: 'Репліки в чаті' },
  },
  admin: { group: { ru: 'Сообщество', uk: 'Спільнота' }, hidden: true },
  access: {
    read: ({ req }) => (isStaff(req.user) && !req.context.chatRead) || chatVisibility(req),
    create: ({ req, data }) =>
      req.context.chatMutation === true &&
      canWriteForum(req.user) &&
      isOwner(req.user, data?.author),
    update: ({ req }) => req.context.safetyMutation === true && isStaff(req.user),
    delete: deny,
  },
  indexes: [
    { fields: ['author', 'clientKey'], unique: true },
    { fields: ['author', 'createdAt'] },
    { fields: ['status', 'deletedAt', 'createdAt'] },
  ],
  fields: [
    ...moderationFields,
    f.rel('author', ['Автор', 'Автор'], 'users', { required: true }),
    f.textarea('text', ['Сообщение', 'Повідомлення'], { required: true, maxLength: 500 }),
    f.select('language', ['Язык', 'Мова'], ['ru', 'uk'], {
      required: true,
      options: communityOptions(['ru', 'uk']),
    }),
    f.rel('replyTo', ['В ответ на', 'Відповідь на'], 'chatMessages'),
    f.text('clientKey', ['Ключ отправки', 'Ключ надсилання'], {
      required: true,
      maxLength: 64,
      access: { read: ({ req, doc }) => isOwner(req.user, doc?.author) },
    }),
    f.checkbox('isOfficial', ['От greywiese', 'Від greywiese'], { required: true }),
    f.select('status', ['Видимость', 'Видимість'], forumPostStatuses, {
      required: true,
      defaultValue: 'pending',
      options: communityOptions(forumPostStatuses),
    }),
    f.date('deletedAt', ['Удалено', 'Вилучено']),
  ],
});

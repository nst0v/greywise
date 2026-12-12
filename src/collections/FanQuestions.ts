import { deny, isOwner, isStaff } from '@/access';
import { isEnabled } from '@/config/features';
import { blockedAuthorConstraints } from '@/modules/account/safety-policy';
import { protectedCommunityField } from '@/modules/community/access';
import { moderationFields } from '@/modules/moderation/fields';
import { defineCollection } from '@/modules/schema/collection';
import {
  communityLanguages,
  communityOptions,
  forumPostStatuses,
} from '@/modules/schema/community-constants';
import { f } from '@/modules/schema/fields';

export const FanQuestions = defineCollection({
  slug: 'fanQuestions',
  labels: {
    singular: { ru: 'Вопрос блогеру', uk: 'Запитання до блогера' },
    plural: { ru: 'Вопросы блогеру', uk: 'Запитання до блогера' },
  },
  admin: {
    group: { ru: 'Сообщество', uk: 'Спільнота' },
    useAsTitle: 'body',
    defaultColumns: ['body', 'status', 'likesCount', 'createdAt'],
    listSearchableFields: ['body'],
  },
  // Payload uses REST to resolve the question in its answer editor.
  endpoints: [],
  access: {
    read: ({ req }) => {
      if (isStaff(req.user)) return true;
      if (req.payloadAPI !== 'local' || !isEnabled('questions')) return false;
      return {
        and: [
          ...blockedAuthorConstraints(req),
          { deletedAt: { exists: false } },
          { 'author.bannedAt': { exists: false } },
          { 'author.deletedAt': { exists: false } },
          { 'author.anonymizedAt': { exists: false } },
          {
            or: [
              { status: { equals: 'visible' } },
              ...(req.user ? [{ author: { equals: req.user.id } }] : []),
            ],
          },
        ],
      };
    },
    create: ({ req, data }) =>
      req.context.questionMutation === true && isOwner(req.user, data?.author),
    update: ({ req }) =>
      (req.context.safetyMutation === true && isStaff(req.user)) ||
      (req.user && req.context.questionMutation === true
        ? { author: { equals: req.user.id } }
        : false),
    delete: deny,
  },
  indexes: [
    { fields: ['author', 'requestId'], unique: true },
    { fields: ['author', 'createdAt'] },
    { fields: ['status', 'likesCount', 'createdAt'] },
  ],
  fields: [
    ...moderationFields,
    f.rel('author', ['Автор', 'Автор'], 'users', {
      required: true,
      access: { update: () => false },
    }),
    f.text('requestId', ['Ключ отправки', 'Ключ запиту'], {
      required: true,
      maxLength: 36,
      admin: { hidden: true },
      access: { read: ({ req }) => isStaff(req.user), update: () => false },
    }),
    f.textarea('body', ['Вопрос', 'Запитання'], {
      required: true,
      maxLength: 600,
      access: { update: () => false },
    }),
    f.select('language', ['Язык', 'Мова'], communityLanguages, {
      required: true,
      options: communityOptions(communityLanguages),
      access: { update: () => false },
    }),
    f.select('status', ['Видимость', 'Видимість'], forumPostStatuses, {
      required: true,
      defaultValue: 'pending',
      options: communityOptions(forumPostStatuses),
      access: protectedCommunityField,
    }),
    f.counter('likesCount', ['Нравится', 'Вподобання']),
    f.date('deletedAt', ['Удалён', 'Видалено'], { access: protectedCommunityField }),
  ],
});

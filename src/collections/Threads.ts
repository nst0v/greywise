import { isAdmin } from '@/access';
import { protectedCommunityField, readThreads } from '@/modules/community/access';
import { validateCommunityWrite } from '@/modules/community/validation';
import { protectLinkedThread } from '@/modules/forum/content-threads';
import { moderationFields } from '@/modules/moderation/fields';
import { checkCommunityContent } from '@/modules/moderation/hooks';
import { defineCollection } from '@/modules/schema/collection';
import {
  communityOptions,
  communityLanguages,
  communityTargets,
  forumPostStatuses,
} from '@/modules/schema/community-constants';
import { f } from '@/modules/schema/fields';

export const Threads = defineCollection({
  slug: 'threads',
  labels: { singular: { ru: 'Тема', uk: 'Тема' }, plural: { ru: 'Темы', uk: 'Теми' } },
  admin: { group: { ru: 'Сообщество', uk: 'Спільнота' } },
  access: {
    read: readThreads,
    create: ({ req }) =>
      isAdmin(req.user) ||
      (Boolean(req.user) &&
        (req.context?.contentDiscussion === true || req.context?.forumMutation === true)),
    update: ({ req }) =>
      isAdmin(req.user) || (Boolean(req.user) && req.context?.forumMutation === true),
    delete: ({ req }) => isAdmin(req.user),
  },
  hooks: {
    beforeValidate: [validateCommunityWrite],
    beforeChange: [protectLinkedThread, checkCommunityContent],
  },
  indexes: [
    { fields: ['category', 'isPinned', 'lastPostAt'] },
    { fields: ['linkedCollection', 'linkedId'], unique: true },
  ],
  fields: [
    ...moderationFields,
    f.select('status', ['Видимость', 'Видимість'], forumPostStatuses, {
      options: communityOptions(forumPostStatuses),
      required: true,
      defaultValue: 'visible',
      access: protectedCommunityField,
    }),
    f.rel('category', ['Раздел', 'Розділ'], 'forumCategories', { required: true }),
    f.rel('author', ['Автор', 'Автор'], 'users', { required: true }),
    f.text('title', ['Заголовок', 'Заголовок'], { required: true, maxLength: 200 }),
    f.rich('body', ['Текст', 'Текст'], { required: true }),
    f.textarea('markdown', ['Исходный текст', 'Початковий текст'], { maxLength: 5000 }),
    f.rel('images', ['Фотографии', 'Світлини'], 'privateMedia', { hasMany: true, maxRows: 4 }),
    f.date('editedAt', ['Изменена', 'Змінена']),
    f.number('minLevel', ['Уровень доступа', 'Рівень доступу'], {
      min: 0,
      defaultValue: 0,
      access: protectedCommunityField,
    }),
    f.checkbox('isVipOnly', ['Только VIP', 'Лише VIP'], { access: protectedCommunityField }),
    f.checkbox('isAdult', ['Для совершеннолетних', 'Для повнолітніх'], {
      access: protectedCommunityField,
    }),
    f.checkbox('linkedPublished', ['Материал опубликован', 'Матеріал опубліковано'], {
      defaultValue: true,
      access: protectedCommunityField,
    }),
    f.select('language', ['Язык', 'Мова'], communityLanguages, {
      options: communityOptions(communityLanguages),
      required: true,
      defaultValue: 'ru',
    }),
    f.checkbox('isPinned', ['Закреплена', 'Закріплена'], { access: protectedCommunityField }),
    f.checkbox('isLocked', ['Ответы закрыты', 'Відповіді закриті'], {
      access: protectedCommunityField,
    }),
    f.checkbox('isOfficial', ['От команды', 'Від команди'], { access: protectedCommunityField }),
    f.select('linkedCollection', ['Связанный раздел', 'Пов’язаний розділ'], communityTargets, {
      options: communityOptions(communityTargets),
    }),
    f.number('linkedId', ['Связанная запись', 'Пов’язаний запис'], { min: 1 }),
    f.counter('repliesCount', ['Ответы', 'Відповіді']),
    f.counter('reactionsCount', ['Реакции', 'Реакції']),
    f.counter('viewsCount', ['Просмотры', 'Перегляди']),
    f.number('hotScore', ['Популярность', 'Популярність'], {
      defaultValue: 0,
      access: protectedCommunityField,
    }),
    f.date('lastPostAt', ['Последний ответ', 'Остання відповідь'], {
      access: protectedCommunityField,
    }),
    f.date('deletedAt', ['Удалена', 'Видалена'], { access: protectedCommunityField }),
  ],
});

import { editorAccess } from '@/access';
import { readBadges } from '@/modules/community/access';
import { defineCollection } from '@/modules/schema/collection';
import { communityOptions, badgeRarities } from '@/modules/schema/community-constants';
import { f } from '@/modules/schema/fields';

export const Badges = defineCollection({
  slug: 'badges',
  labels: { singular: { ru: 'Значок', uk: 'Відзнака' }, plural: { ru: 'Значки', uk: 'Відзнаки' } },
  admin: { group: { ru: 'Значки и опыт', uk: 'Відзнаки й досвід' } },
  access: { ...editorAccess, read: readBadges },

  fields: [
    f.text('code', ['Код', 'Код'], { required: true, unique: true }),
    f.title(),
    f.textarea('description', ['Описание', 'Опис'], { localized: true }),
    f.rel('icon', ['Изображение', 'Зображення'], 'media'),
    f.select('rarity', ['Редкость', 'Рідкість'], badgeRarities, {
      options: communityOptions(badgeRarities),
      required: true,
      defaultValue: 'common',
    }),
    { name: 'criteria', type: 'json', label: { ru: 'Условия получения', uk: 'Умови отримання' } },
    f.checkbox('isSecret', ['Скрыт до получения', 'Приховано до отримання'], {
      defaultValue: false,
    }),
    f.checkbox('isActive', ['Доступен', 'Доступна'], { defaultValue: true }),
  ],
});

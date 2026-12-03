import { isAdmin } from '@/access';
import { assignMemberNumber, prepareUser } from '@/modules/identity/model';
import { defineCollection } from '@/modules/schema/collection';
import { roles } from '@/modules/schema/constants';
import { f } from '@/modules/schema/fields';

import { adminLabels } from '../i18n/admin';
import { currencies, defaultLocale, locales } from '../i18n/config';
import { env } from '../lib/env';
import { adminOrSelf, adminsOnly, hasAdminRole, hasStaffRole } from '../modules/identity/policies';

import type { CollectionConfig, FieldAccess } from 'payload';

const protectedField = {
  create: (({ req }) => isAdmin(req.user)) as FieldAccess,
  update: (({ req }) => isAdmin(req.user)) as FieldAccess,
};
const immutable = { create: () => false, update: () => false };
const roleLabels = {
  fan: ['Участник', 'Учасник'],
  vip: ['VIP', 'VIP'],
  moderator: ['Модератор', 'Модератор'],
  artist: ['Артист', 'Артист'],
  admin: ['Администратор', 'Адміністратор'],
} as const;
export const Users: CollectionConfig = defineCollection({
  hooks: { beforeValidate: [prepareUser], beforeChange: [assignMemberNumber] },
  slug: 'users',
  labels: {
    singular: adminLabels((messages) => messages.users.singular),
    plural: adminLabels((messages) => messages.users.plural),
  },
  timestamps: true,
  admin: { useAsTitle: 'nickname', group: { ru: 'Участники', uk: 'Учасники' } },
  auth: {
    cookies: { sameSite: 'Lax', secure: env.NEXT_PUBLIC_SITE_URL.startsWith('https://') },
    maxLoginAttempts: 5,
    lockTime: 10 * 60 * 1000,
    tokenExpiration: 60 * 60,
  },
  access: {
    admin: ({ req }) => hasStaffRole(req.user),
    create: adminsOnly,
    read: adminOrSelf,
    update: adminOrSelf,
    delete: adminsOnly,
    unlock: adminsOnly,
  },
  endpoints: [
    {
      path: '/first-register',
      method: 'post',
      handler: () => Response.json({ error: 'bootstrap_disabled' }, { status: 403 }),
    },
  ],
  fields: [
    f.text('nickname', ['Никнейм', 'Нікнейм'], {
      required: true,
      unique: true,
      minLength: 3,
      maxLength: 24,
    }),
    f.text('name', ['Имя', 'Ім’я'], { maxLength: 120 }),
    f.text('telegramId', ['Telegram ID', 'Telegram ID'], { unique: true, access: protectedField }),
    f.text('telegramUsername', ['Имя в Telegram', 'Ім’я в Telegram'], {
      maxLength: 32,
      access: protectedField,
    }),
    f.rel('avatar', ['Аватар', 'Аватар'], 'media'),
    f.textarea('bio', ['О себе', 'Про себе'], { maxLength: 280 }),
    f.number('birthYear', ['Год рождения', 'Рік народження'], { min: 1900, max: 2100 }),
    f.text('timezone', ['Часовой пояс', 'Часовий пояс'], { required: true, defaultValue: 'UTC' }),
    f.counter('xp', ['Опыт', 'Досвід']),
    f.number('level', ['Уровень', 'Рівень'], {
      min: 1,
      defaultValue: 1,
      access: immutable,
      admin: { readOnly: true },
    }),
    f.date('consentPdAt', ['Согласие на обработку данных', 'Згода на обробку даних'], {
      access: immutable,
    }),
    f.date('consentRulesAt', ['Согласие с правилами', 'Згода з правилами'], { access: immutable }),
    f.date('adultConfirmedAt', ['Подтверждение совершеннолетия', 'Підтвердження повноліття'], {
      access: immutable,
    }),
    f.text('consentPdVersion', ['Версия согласия на данные', 'Версія згоди на дані'], {
      access: immutable,
    }),
    f.text('consentRulesVersion', ['Версия правил', 'Версія правил'], { access: immutable }),
    f.date('lastSeenAt', ['Последний визит', 'Останній візит'], { access: immutable }),
    f.date('bannedAt', ['Заблокирован', 'Заблоковано'], { access: protectedField }),
    f.textarea('bannedReason', ['Причина блокировки', 'Причина блокування'], {
      access: protectedField,
    }),
    f.date('shadowBannedAt', ['Скрытая блокировка', 'Приховане блокування'], {
      access: protectedField,
    }),
    f.date('mutedUntil', ['Без сообщений до', 'Без повідомлень до'], { access: protectedField }),
    f.group(
      'privacy',
      ['Приватность', 'Приватність'],
      [
        f.checkbox('publicProfile', ['Открытый профиль', 'Відкритий профіль']),
        f.checkbox('showBadges', ['Показывать значки', 'Показувати відзнаки']),
        f.checkbox('showUploads', ['Показывать работы', 'Показувати роботи']),
        f.checkbox('showCity', ['Показывать город', 'Показувати місто']),
      ],
    ),
    f.text('city', ['Город', 'Місто'], { maxLength: 100 }),
    f.text('countryCode', ['Код страны', 'Код країни'], { maxLength: 2 }),
    f.number('memberNumber', ['Номер участника', 'Номер учасника'], {
      unique: true,
      access: immutable,
      admin: { readOnly: true },
    }),
    f.date('deletedAt', ['Удалён', 'Видалено'], { access: protectedField }),

    {
      name: 'locale',
      type: 'select',
      required: true,
      defaultValue: defaultLocale,
      saveToJWT: true,
      index: true,
      label: adminLabels((messages) => messages.users.locale),
      options: locales.map((locale) => ({
        value: locale,
        label:
          locale === 'ru'
            ? { ru: 'Русский', uk: 'Російська' }
            : { ru: 'Украинский', uk: 'Українська' },
      })),
    },
    {
      name: 'currency',
      type: 'select',
      label: adminLabels((messages) => messages.users.currency),
      options: currencies.map((value) => ({ value, label: { ru: value, uk: value } })),
    },
    {
      name: 'roles',
      type: 'select',
      label: adminLabels((messages) => messages.users.roles),
      hasMany: true,
      required: true,
      defaultValue: ['fan'],
      saveToJWT: true,
      index: true,
      access: {
        create: ({ req }) => hasAdminRole(req.user),
        update: ({ req }) => hasAdminRole(req.user),
      },
      options: roles.map((value) => ({
        value,
        label: { ru: roleLabels[value][0], uk: roleLabels[value][1] },
      })),
    },
  ],
});

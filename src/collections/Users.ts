import { z } from 'zod';

import { deny, isAdmin, isOwner } from '@/access';
import { storedInstagramSchema, storedTelegramHandleSchema } from '@/modules/account/personal-data';
import { interests } from '@/modules/account/policies';
import { secondFactorFields } from '@/modules/admin-safety/fields';
import { authEmailConfig } from '@/modules/auth/email';
import {
  afterFanLogin,
  beforeFanLogin,
  rotatePasswordSessions,
  validatePassword,
} from '@/modules/auth/hooks';
import { telegramStrategy } from '@/modules/auth/strategy';
import { assignMemberNumber, prepareUser } from '@/modules/identity/model';
import { moderateProfileText } from '@/modules/identity/profile-safety-hook';
import { protectVipRole } from '@/modules/identity/roles';
import { defineCollection } from '@/modules/schema/collection';
import { roles } from '@/modules/schema/constants';
import { f } from '@/modules/schema/fields';

import { adminLabels, getAdminMessages } from '../i18n/admin';
import { currencies, defaultLocale, locales } from '../i18n/config';
import { env } from '../lib/env';
import { adminOrSelf, adminsOnly, hasAdminRole, hasStaffRole } from '../modules/identity/policies';

import type { CollectionConfig, FieldAccess, PayloadRequest } from 'payload';

const protectedField = {
  create: (({ req }) => isAdmin(req.user)) as FieldAccess,
  update: (({ req }) => isAdmin(req.user)) as FieldAccess,
};
const immutable = { create: () => false, update: () => false };
const privateProfileAccess = {
  create: () => false,
  read: ({ id, req }) => isOwner(req.user, id) || hasStaffRole(req.user),
  update: ({ id, req }) => req.context.authInternal === true && isOwner(req.user, id),
} satisfies Record<'create' | 'read' | 'update', FieldAccess>;
const validateProfileField =
  (schema: z.ZodType) =>
  (value: unknown, { req }: { req: PayloadRequest }) =>
    schema.safeParse(value).success || getAdminMessages(req.i18n.language).schema.invalidProfile;
const safetyField = {
  ...protectedField,
  update: (({ req }) =>
    isAdmin(req.user) ||
    (req.context.safetyMutation === true && hasStaffRole(req.user))) as FieldAccess,
};
const roleLabels = {
  fan: ['Участник', 'Учасник'],
  vip: ['VIP', 'VIP'],
  moderator: ['Модератор', 'Модератор'],
  artist: ['Артист', 'Артист'],
  admin: ['Администратор', 'Адміністратор'],
} as const;
export const Users: CollectionConfig = defineCollection({
  hooks: {
    beforeValidate: [prepareUser, validatePassword],
    beforeChange: [moderateProfileText, assignMemberNumber, protectVipRole, rotatePasswordSessions],
    beforeLogin: [beforeFanLogin],
    afterLogin: [afterFanLogin],
  },
  slug: 'users',
  labels: {
    singular: adminLabels((messages) => messages.users.singular),
    plural: adminLabels((messages) => messages.users.plural),
  },
  timestamps: true,
  admin: { useAsTitle: 'nickname', group: { ru: 'Участники', uk: 'Учасники' } },
  auth: {
    ...authEmailConfig,
    useSessions: true,
    strategies: [telegramStrategy],
    cookies: { sameSite: 'Lax', secure: env.NEXT_PUBLIC_SITE_URL.startsWith('https://') },
    maxLoginAttempts: 5,
    lockTime: 10 * 60 * 1000,
    tokenExpiration: 30 * 24 * 60 * 60,
  },
  access: {
    admin: ({ req }) => hasStaffRole(req.user),
    create: adminsOnly,
    read: (args) =>
      args.req.context.safetyMutation === true && hasStaffRole(args.req.user)
        ? true
        : adminOrSelf(args),
    update: (args) =>
      (args.req.context.forumModeration === true || args.req.context.safetyMutation === true) &&
      hasStaffRole(args.req.user)
        ? true
        : adminOrSelf(args),
    delete: deny,
    unlock: adminsOnly,
  },
  endpoints: [
    {
      path: '/login',
      method: 'post',
      handler: async (req) =>
        (await import('@/modules/auth/native-endpoints')).handleNativeLogin(req),
    },
    {
      path: '/refresh-token',
      method: 'post',
      handler: async (req) =>
        (await import('@/modules/auth/native-endpoints')).handleNativeRefresh(req),
    },
    {
      path: '/logout',
      method: 'post',
      handler: async (req) =>
        (await import('@/modules/auth/native-endpoints')).handleNativeLogout(req),
    },
    {
      path: '/first-register',
      method: 'post',
      handler: () => Response.json({ error: 'bootstrap_disabled' }, { status: 403 }),
    },
  ],
  fields: [
    ...secondFactorFields,
    {
      name: '_verified',
      type: 'checkbox',
      label: { ru: 'Почта подтверждена', uk: 'Пошту підтверджено' },
      access: protectedField,
    },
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
    f.text('vkId', ['VK ID', 'VK ID'], { unique: true, access: protectedField }),
    f.checkbox('emailLoginEnabled', ['Вход по почте', 'Вхід поштою'], {
      defaultValue: true,
      access: immutable,
    }),
    f.number('sessionVersion', ['Версия сессий', 'Версія сеансів'], {
      defaultValue: 0,
      min: 0,
      saveToJWT: true,
      access: immutable,
    }),
    f.rel('avatar', ['Аватар', 'Аватар'], 'media', {
      access: {
        create: () => false,
        update: ({ req }) => isAdmin(req.user) || req.context.authInternal === true,
      },
    }),
    f.textarea('bio', ['О себе', 'Про себе'], { maxLength: 280 }),
    f.number('birthYear', ['Год рождения', 'Рік народження'], {
      min: 1900,
      max: 2100,
      access: privateProfileAccess,
    }),
    f.text('birthDate', ['Дата рождения', 'Дата народження'], {
      minLength: 10,
      maxLength: 10,
      access: privateProfileAccess,
      validate: validateProfileField(z.iso.date().nullish()),
    }),
    f.text('instagram', ['Имя в Instagram', 'Ім’я в Instagram'], {
      maxLength: 30,
      access: privateProfileAccess,
      validate: validateProfileField(storedInstagramSchema.nullish()),
    }),
    f.text('telegramHandle', ['Ник в Telegram для профиля', 'Нік у Telegram для профілю'], {
      maxLength: 32,
      access: privateProfileAccess,
      validate: validateProfileField(storedTelegramHandleSchema.nullish()),
    }),
    f.select('gender', ['Пол', 'Стать'], ['male', 'female', 'unspecified'], {
      access: privateProfileAccess,
      options: [
        { value: 'male', label: { ru: 'Мужской', uk: 'Чоловіча' } },
        { value: 'female', label: { ru: 'Женский', uk: 'Жіноча' } },
        { value: 'unspecified', label: { ru: 'Не указан', uk: 'Не вказано' } },
      ],
    }),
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
    f.date('ageConfirmedAt', ['Возраст подтверждён', 'Вік підтверджено'], { access: immutable }),
    f.number(
      'ageConfirmedMinimum',
      ['Минимальный возраст при согласии', 'Мінімальний вік на час згоди'],
      {
        min: 1,
        max: 120,
        access: immutable,
      },
    ),
    f.text('consentPdVersion', ['Версия согласия на данные', 'Версія згоди на дані'], {
      access: immutable,
    }),
    f.text('consentRulesVersion', ['Версия правил', 'Версія правил'], { access: immutable }),
    f.date('lastSeenAt', ['Последний визит', 'Останній візит'], { access: immutable }),
    f.date('onboardingCompletedAt', ['Знакомство завершено', 'Знайомство завершено'], {
      access: immutable,
    }),
    f.select('interests', ['Интересы', 'Зацікавлення'], interests, {
      hasMany: true,
      options: [
        { value: 'music', label: { ru: 'Новая музыка', uk: 'Нова музика' } },
        { value: 'concerts', label: { ru: 'Концерты', uk: 'Концерти' } },
        { value: 'merch', label: { ru: 'Мерч', uk: 'Мерч' } },
        { value: 'blog', label: { ru: 'Журнал', uk: 'Журнал' } },
        { value: 'courses', label: { ru: 'Курсы', uk: 'Курси' } },
        { value: 'fanArt', label: { ru: 'Фан-арт', uk: 'Фанарт' } },
        { value: 'discussions', label: { ru: 'Обсуждения', uk: 'Обговорення' } },
      ],
    }),
    f.rel('pinnedBadges', ['Закреплённые значки', 'Закріплені відзнаки'], 'userBadges', {
      hasMany: true,
      maxRows: 3,
      access: {
        create: () => false,
        update: ({ req }) => isAdmin(req.user) || req.context.authInternal === true,
      },
    }),
    f.date('bannedAt', ['Заблокирован', 'Заблоковано'], { access: safetyField }),
    f.textarea('bannedReason', ['Причина блокировки', 'Причина блокування'], {
      access: safetyField,
    }),
    f.date('shadowBannedAt', ['Скрытая блокировка', 'Приховане блокування'], {
      access: safetyField,
    }),
    f.date('trustRevokedAt', ['Доверие отозвано', 'Довіру відкликано'], {
      access: safetyField,
    }),
    f.rel('blockedUsers', ['Заблокированные участники', 'Заблоковані учасники'], 'users', {
      hasMany: true,
      maxRows: 500,
      access: immutable,
    }),
    f.rel('mutedThreads', ['Темы без уведомлений', 'Теми без сповіщень'], 'threads', {
      hasMany: true,
      maxRows: 500,
      access: immutable,
    }),
    f.date('mutedUntil', ['Без сообщений до', 'Без повідомлень до'], {
      access: {
        ...protectedField,
        update: ({ req }) =>
          isAdmin(req.user) ||
          ((req.context.forumModeration === true || req.context.safetyMutation === true) &&
            hasStaffRole(req.user)),
      },
    }),
    f.group(
      'privacy',
      ['Приватность', 'Приватність'],
      [
        f.checkbox('publicProfile', ['Открытый профиль', 'Відкритий профіль']),
        f.checkbox('hideActivity', ['Скрыть мою активность', 'Приховати мою активність']),
        f.checkbox('showBadges', ['Показывать значки', 'Показувати відзнаки']),
        f.checkbox('showUploads', ['Показывать работы', 'Показувати роботи']),
        f.checkbox('showCity', ['Показывать город', 'Показувати місто']),
        f.checkbox('showInstagram', ['Показывать ник в Instagram', 'Показувати нік в Instagram'], {
          access: privateProfileAccess,
        }),
        f.checkbox(
          'showTelegramHandle',
          ['Показывать ник в Telegram', 'Показувати нік у Telegram'],
          {
            access: privateProfileAccess,
          },
        ),
        f.checkbox(
          'showBirthDate',
          ['Показывать день и месяц рождения', 'Показувати день і місяць народження'],
          { access: privateProfileAccess },
        ),
        f.checkbox('showGender', ['Показывать пол', 'Показувати стать'], {
          access: privateProfileAccess,
        }),
        f.checkbox('leaderboardOptOut', ['Скрыть из рейтинга', 'Приховати з рейтингу'], {
          defaultValue: false,
        }),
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
    f.date('anonymizedAt', ['Обезличен', 'Знеособлено'], { access: immutable }),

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
      defaultValue: 'EUR',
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

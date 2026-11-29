import { APIError, type CollectionConfig } from 'payload';

import ru from '../../messages/ru/admin-lite.json';
import uk from '../../messages/uk/admin-lite.json';
import { localeConfig, locales } from '../i18n/config';
import { env } from '../lib/env';
import { adminOrSelf, adminsOnly, hasAdminRole, hasStaffRole } from '../modules/identity/policies';
import { staffWriteSchema } from '../modules/identity/validation';

export const Users: CollectionConfig = {
  hooks: {
    beforeValidate: [
      ({ data, req }) => {
        const result = staffWriteSchema.safeParse(data ?? {});
        if (!result.success)
          throw new APIError(req.locale === 'uk' ? uk.users.invalid : ru.users.invalid, 400);
        return result.data;
      },
    ],
  },
  slug: 'users',
  labels: {
    singular: { ru: ru.users.singular, uk: uk.users.singular },
    plural: { ru: ru.users.plural, uk: uk.users.plural },
  },
  admin: { useAsTitle: 'email' },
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
    {
      name: 'locale',
      type: 'select',
      required: true,
      defaultValue: 'ru',
      saveToJWT: true,
      index: true,
      label: { ru: ru.users.locale, uk: uk.users.locale },
      options: locales.map((locale) => ({ value: locale, label: localeConfig[locale].name })),
    },
    {
      name: 'currency',
      type: 'select',
      label: { ru: ru.users.currency, uk: uk.users.currency },
      options: ['RUB', 'UAH'],
    },
    {
      name: 'roles',
      type: 'select',
      label: { ru: ru.users.roles, uk: uk.users.roles },
      hasMany: true,
      required: true,
      defaultValue: ['moderator'],
      saveToJWT: true,
      index: true,
      access: {
        create: ({ req }) => hasAdminRole(req.user),
        update: ({ req }) => hasAdminRole(req.user),
      },
      options: [
        { value: 'admin', label: { ru: ru.users.admin, uk: uk.users.admin } },
        { value: 'artist', label: { ru: ru.users.artist, uk: uk.users.artist } },
        { value: 'moderator', label: { ru: ru.users.moderator, uk: uk.users.moderator } },
      ],
    },
  ],
};

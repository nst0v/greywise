import { APIError, type CollectionConfig } from 'payload';

import { adminLabels, getAdminMessages } from '../i18n/admin';
import { currencies, defaultLocale, localeConfig, locales } from '../i18n/config';
import { env } from '../lib/env';
import { adminOrSelf, adminsOnly, hasAdminRole, hasStaffRole } from '../modules/identity/policies';
import { staffWriteSchema } from '../modules/identity/validation';

export const Users: CollectionConfig = {
  hooks: {
    beforeValidate: [
      ({ data, req }) => {
        const result = staffWriteSchema.safeParse(data ?? {});
        const messages = getAdminMessages(req.i18n.language);
        if (!result.success) throw new APIError(messages.users.invalid, 400);
        return result.data;
      },
    ],
  },
  slug: 'users',
  labels: {
    singular: adminLabels((messages) => messages.users.singular),
    plural: adminLabels((messages) => messages.users.plural),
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
      defaultValue: defaultLocale,
      saveToJWT: true,
      index: true,
      label: adminLabels((messages) => messages.users.locale),
      options: locales.map((locale) => ({ value: locale, label: localeConfig[locale].name })),
    },
    {
      name: 'currency',
      type: 'select',
      label: adminLabels((messages) => messages.users.currency),
      options: [...currencies],
    },
    {
      name: 'roles',
      type: 'select',
      label: adminLabels((messages) => messages.users.roles),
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
        { value: 'admin', label: adminLabels((messages) => messages.users.admin) },
        { value: 'artist', label: adminLabels((messages) => messages.users.artist) },
        { value: 'moderator', label: adminLabels((messages) => messages.users.moderator) },
      ],
    },
  ],
};

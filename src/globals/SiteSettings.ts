import { APIError, type GlobalConfig } from 'payload';

import { adminLabels, getAdminMessages } from '../i18n/admin';
import { editSiteSettings } from '../modules/settings/access';
import { siteSettingsWriteSchema } from '../modules/settings/validation';

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: adminLabels((messages) => messages.settings.title),
  access: { read: () => true, update: editSiteSettings },
  hooks: {
    beforeValidate: [
      ({ data, req }) => {
        const parsed = siteSettingsWriteSchema.safeParse(data ?? {});
        if (!parsed.success) {
          const messages = getAdminMessages(req.i18n.language);
          throw new APIError(messages.settings.invalid, 400);
        }
        return parsed.data;
      },
    ],
  },
  fields: [
    {
      name: 'announcement',
      type: 'text',
      localized: true,
      maxLength: 160,
      label: adminLabels((messages) => messages.settings.announcement),
    },
    {
      name: 'footerCredit',
      type: 'text',
      localized: true,
      maxLength: 160,
      label: adminLabels((messages) => messages.settings.footerCredit),
    },
    {
      name: 'telegramUrl',
      type: 'text',
      localized: true,
      label: adminLabels((messages) => messages.settings.telegramUrl),
    },
  ],
};

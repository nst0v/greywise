import { randomBytes } from 'node:crypto';

import type { Locale } from '@/i18n/config';
import type { Role } from '@/modules/schema/constants';

export function userFactory(locale: Locale, index: number, role: Role = 'fan') {
  return {
    email: `demo-${role}-${locale}-${index}@greywiese.invalid`,
    password: randomBytes(24).toString('base64url'),
    nickname: `demo_${locale}_${index}`,
    name: locale === 'ru' ? 'Участник из примера' : 'Учасник із прикладу',
    bio: locale === 'ru' ? 'Люблю слушать песни в дороге.' : 'Люблю слухати пісні в дорозі.',
    roles: [role],
    _verified: true,
    locale,
    currency: locale === 'ru' ? ('RUB' as const) : ('UAH' as const),
    timezone: 'UTC',
    privacy: { publicProfile: false, showBadges: false, showUploads: false, showCity: false },
  };
}

export const identityFactories = {
  authAuditLogs: (_locale: Locale, _index: number, refs: Record<string, number>) => ({
    user: refs.users,
    action: 'fixture.created',
  }),
  users: (locale: Locale, index: number) => userFactory(locale, index),
  socialAccounts: (locale: Locale, index: number, refs: Record<string, number>) => ({
    user: refs.users,
    provider: 'telegram',
    providerId: `demo-provider-${locale}-${index}`,
  }),
};

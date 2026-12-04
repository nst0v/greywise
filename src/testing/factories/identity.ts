import { createHash, randomBytes } from 'node:crypto';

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

const visitorHash = (locale: Locale, index: number) =>
  createHash('sha256').update(`factory-visitor:${locale}:${index}`).digest('hex');

export const identityFactories = {
  backupReports: () => ({ status: 'failed', completedAt: '2026-01-01T00:00:00.000Z', bytes: 0 }),
  analyticsVisitors: (locale: Locale, index: number) => ({
    visitorHash: visitorHash(locale, index),
    firstSeen: '2026-01-01T00:00:00.000Z',
    lastSeen: '2026-01-01T00:00:00.000Z',
  }),
  analyticsDays: (locale: Locale, index: number) => ({
    visitorHash: visitorHash(locale, index),
    date: '2026-01-01T00:00:00.000Z',
    locale,
    country: 'ZZ',
  }),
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

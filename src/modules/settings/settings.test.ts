import { describe, expect, it } from 'vitest';

import { canEditSiteSettings } from './access';
import { siteSettingsWriteSchema } from './validation';

const editors = ['admin', 'artist'];

describe('public site settings', () => {
  it.each(editors)('allows %s to edit announcements', (role) => {
    expect(canEditSiteSettings({ roles: [role] })).toBe(true);
  });

  it.each([null, {}, { roles: ['moderator'] }, { roles: ['fan'] }, { roles: 'admin' }])(
    'denies other callers',
    (user) => {
      expect(canEditSiteSettings(user)).toBe(false);
    },
  );

  it('accepts empty settings without inventing announcement or external links', () => {
    expect(siteSettingsWriteSchema.parse({})).toEqual({});
    expect(siteSettingsWriteSchema.parse({ announcement: '', telegramUrl: null })).toEqual({
      announcement: '',
      telegramUrl: null,
    });
  });

  it('accepts independently localized settings and a configured Telegram channel', () => {
    expect(
      siteSettingsWriteSchema.safeParse({
        announcement: { ru: ' Скоро увидимся ', uk: 'Невдовзі зустрінемося' },
        telegramUrl: 'https://t.me/channel_test',
      }).success,
    ).toBe(true);
    expect(siteSettingsWriteSchema.parse({ announcement: '  Тихий вечер  ' }).announcement).toBe(
      'Тихий вечер',
    );
  });

  it('rejects long text and untrusted channel links at the write boundary', () => {
    expect(siteSettingsWriteSchema.safeParse({ announcement: 'x'.repeat(161) }).success).toBe(
      false,
    );
    for (const telegramUrl of [
      'javascript:alert(1)',
      'http://t.me/channel_test',
      'https://example.com/channel_test',
      'https://t.me.evil.invalid/channel_test',
      'https://user:password@t.me/channel_test',
      'https://t.me/channel_test?redirect=https://example.com',
      'https://t.me/channel_test/extra',
      'https://t.me/',
    ]) {
      expect(siteSettingsWriteSchema.safeParse({ telegramUrl }).success).toBe(false);
    }
  });
});

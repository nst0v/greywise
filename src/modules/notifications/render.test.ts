import { describe, expect, it } from 'vitest';

import { renderRecipientNotification } from './render';

describe('recipient language', () => {
  it.each(['ru', 'uk'] as const)(
    'renders email, bot and notification in stored %s',
    async (locale) => {
      const result = await renderRecipientNotification(
        { locale, name: '<fan>', senderLocale: locale === 'ru' ? 'uk' : 'ru' },
        'https://example.test',
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.email.html).toContain(`lang="${locale}"`);
      expect(result.email.html).toContain('&lt;fan&gt;');
      expect(result.email.html).not.toContain('<fan>');
      expect(result.notification.body).toBe(result.telegram.text);
      expect(result.notification.href).toBe(`https://example.test/${locale}`);
      expect(result.notification.title).toBe(
        locale === 'uk' ? 'Для тебе є нова історія' : 'Для тебя есть новая история',
      );
    },
  );

  it('rejects missing recipient preference and unsafe links', async () => {
    expect(await renderRecipientNotification({ name: 'fan' }, 'https://example.test')).toEqual({
      ok: false,
      reason: 'invalid_recipient',
    });
    expect(
      await renderRecipientNotification({ locale: 'uk', name: 'fan' }, 'javascript:alert(1)'),
    ).toEqual({ ok: false, reason: 'invalid_recipient' });
  });
});

import { render } from '@react-email/components';
import { describe, expect, it } from 'vitest';

import { notificationCopy } from './copy';
import { NotificationEmail } from './notification-email';
import { renderNotificationMessage } from './render-message';

describe('bilingual email client snapshots', () => {
  it.each(['ru', 'uk'] as const)(
    '%s keeps accessible light and dark client styles',
    async (locale) => {
      const content = renderNotificationMessage(
        locale,
        'reply',
        {
          localized: {
            ru: { title: '<привет>', body: 'Текст & ещё' },
            uk: { title: '<привіт>', body: 'Текст & далі' },
          },
        },
        'https://portal.example',
      );
      const unsubscribeHref = 'https://portal.example/unsubscribe';
      const html = await render(
        <NotificationEmail
          {...content}
          unsubscribe={{ href: unsubscribeHref, label: notificationCopy[locale].unsubscribe }}
        />,
      );
      expect(html).toContain('prefers-color-scheme:dark');
      expect(html).toContain('color-scheme');
      expect(html).toContain('min-height:44px');
      expect(html).not.toContain(locale === 'ru' ? '<привет>' : '<привіт>');
      expect(html).toMatchSnapshot();
      if (locale === 'uk') expect(html).not.toMatch(/[ыэъё]/iu);
    },
  );
  it('rewrites sender-locale paths and rejects external or protocol-relative deep links', () => {
    for (const href of ['https://evil.example', '//evil.example', 'javascript:alert(1)'])
      expect(renderNotificationMessage('uk', 'reply', { href }).href).toBe(
        'http://localhost:3000/uk/account/notifications',
      );
    expect(renderNotificationMessage('uk', 'reply', { href: '/ru/forum/t/hello' }).href).toBe(
      'http://localhost:3000/uk/forum/t/hello',
    );
  });
});

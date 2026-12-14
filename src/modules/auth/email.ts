import { render } from '@react-email/components';
import { createTranslator } from 'next-intl';
import { createElement } from 'react';

import { isLocale, type Locale } from '@/i18n/config';
import { env } from '@/lib/env';
import { NotificationEmail } from '@/modules/notifications/notification-email';

import ru from '../../../messages/ru/emails.json';
import uk from '../../../messages/uk/emails.json';

import type { IncomingAuthType } from 'payload';

function emailCopy(locale: Locale, catalog: typeof ru) {
  const t = createTranslator({ locale, messages: { emails: catalog }, namespace: 'emails' });
  return {
    verify: {
      subject: t('auth.verify.subject'),
      body: t('auth.verify.body'),
      action: t('auth.verify.action'),
    },
    reset: {
      subject: t('auth.reset.subject'),
      body: t('auth.reset.body'),
      action: t('auth.reset.action'),
    },
    export: {
      subject: t('auth.export.subject'),
      body: t('auth.export.body'),
      action: t('auth.export.action'),
    },
    telegram: {
      subject: t('auth.telegram.subject'),
      body: t('auth.telegram.body'),
      action: t('auth.telegram.action'),
    },
  };
}
export const authEmailCopy = { ru: emailCopy('ru', ru), uk: emailCopy('uk', uk) };
const copy = authEmailCopy;
export type AuthEmailKind = keyof typeof copy.ru;

export async function renderAuthEmail(locale: Locale, kind: AuthEmailKind, url: string) {
  const text = copy[locale][kind];
  return {
    subject: text.subject,
    html: await render(createElement(NotificationEmail, { locale, ...text, href: url })),
  };
}
export async function renderRegistrationEmail(locale: Locale, code: string) {
  const t = createTranslator({
    locale,
    messages: { emails: locale === 'uk' ? uk : ru },
    namespace: 'emails',
  });
  const subject = t('auth.registration.subject');
  const body = t('auth.registration.body');
  return {
    subject,
    text: [subject, code, body].join('\n\n'),
    html: await render(createElement(NotificationEmail, { locale, subject, body, code })),
  };
}

const userLocale = (user: unknown): Locale => {
  const locale: unknown =
    user && typeof user === 'object' ? Reflect.get(user, 'locale') : undefined;
  return typeof locale === 'string' && isLocale(locale) ? locale : 'ru';
};
function authUrl(user: unknown, kind: 'verify' | 'reset', token: string) {
  const url = new URL(`/${userLocale(user)}/auth/${kind}`, env.NEXT_PUBLIC_SITE_URL);
  url.searchParams.set('token', token);
  return url.toString();
}
export const authEmailConfig = {
  verify: {
    generateEmailHTML: async ({ user, token }) =>
      (await renderAuthEmail(userLocale(user), 'verify', authUrl(user, 'verify', token))).html,
    generateEmailSubject: ({ user }) => copy[userLocale(user)].verify.subject,
  },
  forgotPassword: {
    expiration: 60 * 60 * 1000,
    generateEmailHTML: async (args) =>
      (
        await renderAuthEmail(
          userLocale(args?.user),
          'reset',
          authUrl(args?.user, 'reset', args?.token ?? ''),
        )
      ).html,
    generateEmailSubject: (args) => copy[userLocale(args?.user)].reset.subject,
  },
} satisfies Pick<IncomingAuthType, 'verify' | 'forgotPassword'>;

import 'server-only';

import { render } from '@react-email/components';
import { createTranslator } from 'next-intl';
import { createElement } from 'react';
import { z } from 'zod';

import { locales } from '@/i18n/config';
import { getCatalog } from '@/i18n/messages';
import { getPathname } from '@/i18n/navigation';

import { NotificationEmail } from './notification-email';

const recipientSchema = z.object({
  locale: z.enum(locales),
  name: z.string().trim().min(1).max(100),
});
const siteSchema = z.url().refine((value) => ['https:', 'http:'].includes(new URL(value).protocol));

export async function renderRecipientNotification(recipientInput: unknown, siteInput: unknown) {
  const parsedRecipient = recipientSchema.safeParse(recipientInput);
  const parsedSite = siteSchema.safeParse(siteInput);
  if (!parsedRecipient.success || !parsedSite.success)
    return { ok: false, reason: 'invalid_recipient' } as const;
  const recipient = parsedRecipient.data;
  const messages = await getCatalog(recipient.locale, ['emails']);
  const t = createTranslator({ locale: recipient.locale, messages, namespace: 'emails' });
  const subject = t('notificationSubject');
  const body = t('notificationBody', { name: recipient.name });
  const action = t('notificationAction');
  const href = new URL(
    getPathname({ locale: recipient.locale, href: '/' }),
    parsedSite.data,
  ).toString();
  const email = await render(
    createElement(NotificationEmail, { locale: recipient.locale, subject, body, action, href }),
  );
  return {
    ok: true,
    locale: recipient.locale,
    email: { subject, html: email },
    telegram: { text: body, action, href },
    notification: { title: subject, body, href },
  } as const;
}

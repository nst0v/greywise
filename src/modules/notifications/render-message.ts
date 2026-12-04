import { notificationCopy } from './copy';
import { notificationDataSchema } from './model';

import type { NotificationType } from './model';
import type { Locale } from '@/i18n/config';

export function renderNotificationMessage(
  locale: Locale,
  type: NotificationType,
  data: unknown,
  siteUrl = 'http://localhost:3000',
) {
  const parsed = notificationDataSchema.safeParse(data);
  const payload = parsed.success ? parsed.data : undefined;
  const copy = notificationCopy[locale];
  const content = payload?.localized?.[locale] ?? copy.types[type];
  let path = payload?.href ?? `/${locale}/account/notifications`;
  if (!path.startsWith('/') || path.startsWith('//')) path = `/${locale}/account/notifications`;
  path = path.replace(/^\/(?:ru|uk)(?=\/|$)/u, `/${locale}`);
  if (!/^\/(?:ru|uk)(?:\/|$)/u.test(path)) path = `/${locale}${path}`;
  return {
    locale,
    subject: content.title,
    body: content.body,
    action: copy.action,
    href: new URL(path, siteUrl).toString(),
  };
}

import { defaultPreference } from '@/modules/notifications/model';

import type { NotificationChannel, NotificationType } from '@/modules/notifications/model';

const interestTypes: Record<string, readonly NotificationType[]> = {
  music: ['release', 'video'],
  concerts: ['event'],
  courses: ['course'],
  discussions: ['reply', 'mention', 'reaction', 'threadActivity'],
  fanArt: ['upload', 'contest', 'reaction'],
  merch: ['merchReminder'],
  blog: ['post'],
};
export function accountNotificationEnabled(
  type: NotificationType,
  channel: NotificationChannel,
  selected: readonly string[],
  telegramLinked: boolean,
  explicit?: { email: boolean; telegram: boolean },
) {
  const relevant =
    defaultPreference(type, 'email') ||
    ['badge', 'moderation', 'upload', 'contest', 'announcement'].includes(type) ||
    selected.some((interest) => interestTypes[interest]?.includes(type));
  if (channel === 'inApp') return relevant;
  if (channel === 'email')
    return explicit ? explicit.email && relevant : defaultPreference(type, 'email');
  return (
    telegramLinked &&
    (explicit ? explicit.telegram && relevant : relevant && defaultPreference(type, 'telegram'))
  );
}

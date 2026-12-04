import { defaultPreference, transactionalTypes } from './model';

import type { NotificationChannel, NotificationType } from './model';

export function localDay(now: Date, timezone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
export function validTimezone(timezone: string | null | undefined): string {
  try {
    new Intl.DateTimeFormat('en', { timeZone: timezone ?? 'UTC' }).format();
    return timezone ?? 'UTC';
  } catch {
    return 'UTC';
  }
}
export function inQuietHours(
  now: Date,
  timezone: string,
  from?: string | null,
  to?: string | null,
): boolean {
  if (!from || !to || from === to) return false;
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone: validTimezone(timezone),
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now);
  return from < to ? clock >= from && clock < to : clock >= from || clock < to;
}
export function quietHoursEnd(
  now: Date,
  timezone: string,
  from?: string | null,
  to?: string | null,
): Date {
  let candidate = new Date(now);
  // Walk UTC minutes so DST gaps and repeated local hours cannot strand a delivery.
  for (let minute = 0; minute < 26 * 60 && inQuietHours(candidate, timezone, from, to); minute++)
    candidate = new Date(candidate.getTime() + 60_000);
  return candidate;
}
export function deliveryDecision(input: {
  type: NotificationType;
  channel: NotificationChannel;
  enabled?: boolean;
  quietFrom?: string | null;
  quietTo?: string | null;
  timezone: string;
  pushesToday: number;
  now: Date;
}): 'send' | 'disabled' | 'quiet' | 'cap' {
  if (!(input.enabled ?? defaultPreference(input.type, input.channel))) return 'disabled';
  if (input.channel === 'inApp') return 'send';
  if (inQuietHours(input.now, input.timezone, input.quietFrom, input.quietTo)) return 'quiet';
  if (!transactionalTypes.includes(input.type) && input.pushesToday >= 3) return 'cap';
  return 'send';
}

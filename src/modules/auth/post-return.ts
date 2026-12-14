import type { Locale } from '@/i18n/config';

// Only a completed sign-in returning home can resume an in-site action.
// Keep required onboarding and account-linking redirects intact.
export function postLoginDestination(next: string, locale: Locale, search: string) {
  const destination = new URLSearchParams(search).get('returnTo');
  if (next !== '/' + locale + '/' || !destination?.startsWith('/' + locale + '/')) return next;
  if (destination === '/' + locale + '/fans?pin=1') return destination;
  if (
    /^\/(?:ru|uk)\/community(?:\/[a-z0-9_-]+)?\?compose=1$/u.test(destination) ||
    /^\/(?:ru|uk)\/community\/t\/[1-9]\d*-discussion$/u.test(destination)
  )
    return destination;
  try {
    return /^\/(?:ru|uk)\/journal\/[\p{L}\p{N}_-]+#(?:discussion|post-comments)$/u.test(
      decodeURIComponent(destination),
    )
      ? destination
      : next;
  } catch {
    return next;
  }
}

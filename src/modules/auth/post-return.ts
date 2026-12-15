import { pollIdSchema } from '@/modules/polls/model';
import { questionsHref } from '@/modules/questions/paths';

import type { Locale } from '@/i18n/config';

const courseCheckout =
  /^\/(?:ru|uk)\/checkout\?kind=course&productId=([1-9]\d{0,15})&currency=(?:EUR|RUB|UAH)&tariff=[a-zA-Z0-9-]{1,64}$/u;

// Only a completed sign-in can resume an in-site action.
// Keep required onboarding and account-linking redirects intact.
export function postLoginDestination(next: string, locale: Locale, search: string) {
  const destination = new URLSearchParams(search).get('returnTo');
  if (
    (next !== '/' + locale + '/' && next !== '/' + locale + '/account') ||
    !destination?.startsWith('/' + locale + '/')
  )
    return next;
  if (destination === '/' + locale + '/fans?pin=1') return destination;
  if (destination === questionsHref(locale, { section: 'ask' })) return destination;
  const poll = '/' + locale + '/polls/';
  if (
    destination.startsWith(poll) &&
    pollIdSchema.safeParse(destination.slice(poll.length)).success
  )
    return destination;
  const checkout = courseCheckout.exec(destination);
  if (checkout && Number.isSafeInteger(Number(checkout[1]))) return destination;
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

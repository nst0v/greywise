import { levels } from './levels';

import type { BadgeView } from './types';

const fashion = new Map([
  ['hermes-parcel', 'parcel'],
  ['chanel-keyring', 'keyring'],
  ['gucci-scarf', 'scarf'],
  ['dior-perfume', 'perfume'],
  ['hermes-birkin', 'birkin'],
  ['hermesovka', 'hermesovka'],
]);

const artwork = new Map<string, string>([
  ...levels.map(({ key, metal }) => [`level-${key}`, metal] as const),
  ...fashion,
  ['newcomer', 'letter'],
  ['map-heart', 'map-heart'],
  ['linked-telegram', 'linked-telegram'],
  ['linked-instagram', 'linked-instagram'],
  ['vip', 'crown'],
  ['early-100', 'hundred'],
  ['concert-goer', 'ticket'],
  ['release-day-listener', 'vinyl'],
  ['contest-winner', 'cup'],
  ['fan-of-month', 'sun'],
  ['top-commenter', 'reply'],
  ['collector', 'gift'],
  ['student', 'cap'],
  ['secret-midnight', 'moon'],
  ['secret-week', 'camera'],
  ['secret-cam', 'mic'],
  ['secret', 'lock'],
]);

// CMS codes never become file paths. A camellia stands in for custom awards.
export function awardImage(code: string, large = false) {
  return `/icons/awards/${large ? 'large/' : ''}${artwork.get(code) ?? 'camellia'}.webp`;
}

export function awardCollections(badges: readonly BadgeView[]) {
  const known = badges.filter((badge) => !badge.secret || !badge.locked);
  const byCode = new Map(known.map((badge) => [badge.code, badge]));
  const medals = levels.flatMap((level) => {
    const badge = byCode.get(`level-${level.key}`);
    return badge ? [{ ...level, badge }] : [];
  });
  const accessories = [...fashion.keys()].flatMap((code) => byCode.get(code) ?? []);
  const featured = new Set([...medals.map(({ badge }) => badge), ...accessories]);
  const club = badges.filter((badge) => !featured.has(badge) && !badge.secret);
  const secrets = badges.filter((badge) => !featured.has(badge) && badge.secret);
  return { medals, accessories, club, secrets };
}

export type ClubMedal = ReturnType<typeof awardCollections>['medals'][number];

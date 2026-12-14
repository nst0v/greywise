import { existsSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { badgeCatalog, fashionBadges } from './catalog';
import { awardCollections, awardImage } from './presentation';

const badges = badgeCatalog.map((entry, id) => ({
  id,
  code: entry.code,
  rarity: entry.rarity,
  title: entry.title[0],
  description: entry.description[0],
  secret: Boolean(entry.isSecret),
  locked: true,
  awardId: null,
  progress: null,
}));

describe('award display', () => {
  it('keeps medal thresholds and the two Hermès items in order independently of CMS IDs', () => {
    const { medals, accessories, club, secrets } = awardCollections([...badges].reverse());
    expect(medals.map(({ metal, xp }) => [metal, xp])).toEqual([
      ['bronze', 0],
      ['silver', 100],
      ['gold', 500],
      ['diamond', 2000],
    ]);
    expect(accessories.map(({ code }) => code)).toEqual(fashionBadges.map(({ code }) => code));
    expect(
      new Set([...medals.map(({ badge }) => badge), ...accessories, ...club, ...secrets]).size,
    ).toBe(badges.length);
  });
  it('does not repopulate missing or secret items from the seed', () => {
    const hidden = badges.map((badge) => ({ ...badge, secret: true }));
    expect(awardCollections(hidden)).toEqual({
      medals: [],
      accessories: [],
      club: [],
      secrets: hidden,
    });
    expect(awardCollections([]).medals).toEqual([]);
  });
  it('has a thumbnail and a close-up per item, a lock and a safe custom fallback', () => {
    for (const large of [false, true]) {
      const paths = [
        ...badges.map(({ code }) => awardImage(code, large)),
        awardImage('secret', large),
        awardImage('../../invalid', large),
      ];
      expect(new Set(paths).size).toBe(badges.length + 2);
      for (const path of paths) expect(existsSync('public' + path), path).toBe(true);
      expect(awardImage('constructor', large)).toBe(awardImage('../../invalid', large));
    }
  });
});

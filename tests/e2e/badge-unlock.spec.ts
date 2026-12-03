import { expect, test } from '@playwright/test';

import copy from '../../messages/ru/badges.json' with { type: 'json' };

import type { BadgeState, BadgeView } from '@/modules/badges/types';

const badge: BadgeView = {
  id: 987650,
  awardId: 987651,
  code: 'newcomer',
  title: 'Первые дни',
  description: '',
  rarity: 'common',
  locked: false,
  secret: false,
  progress: null,
};
const state: BadgeState = {
  badges: [badge],
  pendingUnlocks: [badge],
  pinned: [],
  checklist: [],
  xp: 2,
  leaderboardOptOut: false,
  firstWeek: true,
};

test('claims an unlock once, keeps animation still with reduced motion and can pin', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let claimed = false;
  let pins: unknown;
  await page.route('**/api/badges/**', async (route) => {
    const action = new URL(route.request().url()).pathname.split('/').at(-1);
    if (action === 'state') return route.fulfill({ json: state });
    if (action === 'ack') {
      const first = !claimed;
      claimed = true;
      return route.fulfill({ json: { claimed: first } });
    }
    if (action === 'pins') pins = route.request().postDataJSON();
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto('/ru/auth/login');
  const toast = page.getByTestId('badge-unlock');
  await expect(toast).toBeVisible();
  await expect(toast).toHaveCSS('animation-name', 'none');
  await toast.getByRole('button', { name: copy.showOnProfile }).click();
  await expect(toast).toHaveCount(0);
  expect(pins).toEqual({ ids: [badge.awardId] });
  await page.reload();
  await expect(toast).toHaveCount(0);
});

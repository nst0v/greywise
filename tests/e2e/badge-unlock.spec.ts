import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { env } from '@/lib/env';
import { fashionBadges, mapHeartBadge } from '@/modules/badges/catalog';
import { awardImage } from '@/modules/badges/presentation';

import copy from '../../messages/ru/badges.json' with { type: 'json' };
import uk from '../../messages/uk/badges.json' with { type: 'json' };

import type { BadgeState } from '@/modules/badges/types';

const ownerSchema = z.object({
  fanToken: z.string().min(1),
  awardId: z.number().positive(),
  title: z.string().min(1),
});

function fixture(action: 'create-owner' | 'delete', file: string) {
  execFileSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/badge-fixtures.ts',
      action,
      file,
    ],
    { timeout: 60000, stdio: 'pipe' },
  );
}

const ownerTest = test.extend<{ owner: z.infer<typeof ownerSchema> }>({
  owner: async ({ page, context }, run) => {
    test.skip(
      !/^\/greywiese_(?:[a-z0-9_]+_test|demo_verify)$/u.test(new URL(env.DATABASE_URI).pathname),
      'Requires an isolated verification database',
    );
    test.setTimeout(120000);
    await mkdir('.local', { recursive: true });
    const file = path.resolve('.local', 'badge-owner-' + randomUUID() + '.json');
    fixture('create-owner', file);
    try {
      const owner = ownerSchema.parse(JSON.parse(await readFile(file, 'utf8')));
      await context.addCookies([
        {
          name: 'payload-token',
          value: owner.fanToken,
          url: env.NEXT_PUBLIC_SITE_URL,
          httpOnly: true,
        },
      ]);
      await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'closed'));
      await run(owner);
    } finally {
      try {
        fixture('delete', file);
      } finally {
        await rm(file, { force: true });
      }
    }
  },
});

ownerTest(
  'a fan gets one reduced-motion unlock and can unpin and repin their Hermès bag',
  async ({ page, owner }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/ru/fans/badges');
    const toast = page.getByTestId('badge-unlock');
    await expect(toast).toContainText(owner.title);
    await expect(toast).toHaveCSS('animation-name', 'none');
    await expect(toast.locator('[data-confetti]')).toHaveCSS('display', 'none');
    await toast.getByRole('button', { name: copy.close, exact: true }).focus();
    const audit = await new AxeBuilder({ page }).include('[data-testid="badge-unlock"]').analyze();
    expect(audit.violations).toEqual([]);
    const art = toast.locator('img[alt=""]');
    await expect(art).toBeVisible();
    await expect
      .poll(() => art.evaluate((node: HTMLImageElement) => node.naturalWidth))
      .toBeGreaterThan(0);

    const main = page.getByRole('main');
    const parcel = main.getByRole('article').filter({
      has: page.getByRole('heading', { name: owner.title, level: 3 }),
    });
    async function reloadAndCheck(pinned: boolean) {
      await page.reload();
      const state = await page.request.get('/api/badges/state?locale=ru', {
        headers: { origin: new URL(page.url()).origin },
      });
      expect(state.ok()).toBe(true);
      expect(await state.json()).toMatchObject({
        pinned: pinned ? [owner.awardId] : [],
        pendingUnlocks: [],
      });
      await expect(toast).toHaveCount(0);
      await expect(
        parcel.getByRole('button', { name: pinned ? copy.unpin : copy.pin }),
      ).toBeVisible();
    }
    await toast.getByRole('button', { name: copy.showOnProfile }).click();
    await expect(toast).toHaveCount(0);
    await expect(parcel.getByRole('button', { name: copy.unpin })).toBeVisible();
    await reloadAndCheck(true);

    for (const pinned of [false, true]) {
      await parcel.getByRole('button', { name: pinned ? copy.pin : copy.unpin }).click();
      const save = main.getByRole('button', { name: copy.save, exact: true });
      await expect(save).toBeInViewport();
      await save.click();
      await expect(main.getByText(copy.saved, { exact: true })).toBeInViewport();
      await reloadAndCheck(pinned);
    }
  },
);

ownerTest(
  'two different awards each get confetti once, even if a stale response repeats both',
  async ({ page, owner }) => {
    const parcel = fashionBadges.find((badge) => badge.code === 'hermes-parcel');
    if (!parcel) throw new Error('Missing fixture award');
    const awards = [mapHeartBadge, parcel].map((badge, index) => ({
      id: index + 1,
      awardId: owner.awardId + index,
      code: badge.code,
      title: badge.title[1],
      description: badge.description[1],
      rarity: badge.rarity,
      secret: false,
      locked: false,
      progress: null,
    }));
    const state: BadgeState = {
      badges: awards,
      pendingUnlocks: awards,
      pinned: [],
      xp: 0,
      checklist: [],
      firstWeek: false,
      leaderboardOptOut: false,
    };
    const claims: number[] = [];
    const stateUrl = '**/api/badges/state?locale=uk';
    await page.route(stateUrl, (route) => route.fulfill({ json: state }));
    await page.route('**/api/badges/visit', (route) => route.fulfill({ json: { ok: true } }));
    await page.route('**/api/badges/ack', async (route) => {
      const { awardId } = z.object({ awardId: z.number() }).parse(route.request().postDataJSON());
      const claimed = !claims.includes(awardId);
      claims.push(awardId);
      await route.fulfill({ json: { claimed } });
    });

    await page.emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'dark' });
    await page.clock.install();
    await page.goto('/uk/fans/badges', { waitUntil: 'domcontentloaded' });
    const toast = page.getByTestId('badge-unlock');
    const confetti = toast.locator('[data-confetti]');
    const animating = () =>
      confetti.evaluateAll((layers) =>
        layers.some((node) =>
          node
            .getAnimations({ subtree: true })
            .some((animation) => animation.playState === 'running'),
        ),
      );
    for (const [index, award] of awards.entries()) {
      await expect(toast).toContainText(award.title);
      await expect(toast).toBeInViewport();
      await expect(confetti).toHaveCSS('pointer-events', 'none');
      await expect.poll(animating).toBe(true);
      await expect(toast.locator('img')).toHaveAttribute('src', awardImage(award.code));
      await expect(toast.getByRole('button', { name: uk.showOnProfile })).toBeVisible();
      if (index === 0) {
        // The mock clock advances JS timers, not CSS. Let the first burst actually finish.
        await expect.poll(animating).toBe(false);
        await page.clock.fastForward(8500);
      } else {
        await toast.getByRole('button', { name: uk.close, exact: true }).click();
      }
    }
    await expect(toast).toHaveCount(0);
    // A later poll may still contain the awards that were just acknowledged.
    await Promise.all([page.waitForResponse(stateUrl), page.clock.fastForward(21000)]);
    await page.clock.runFor(250);
    await expect(toast).toHaveCount(0);
    expect(claims).toEqual(awards.map((award) => award.awardId));
  },
);

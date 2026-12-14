import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { env } from '@/lib/env';

import copy from '../../messages/ru/badges.json' with { type: 'json' };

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

test('a fan gets one reduced-motion unlock and can unpin and repin their Hermès bag', async ({
  page,
  context,
}) => {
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
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'closed'));
    await page.goto('/ru/fans/badges');
    const toast = page.getByTestId('badge-unlock');
    await expect(toast).toContainText(owner.title);
    await expect(toast).toHaveCSS('animation-name', 'none');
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
  } finally {
    try {
      fixture('delete', file);
    } finally {
      await rm(file, { force: true });
    }
  }
});

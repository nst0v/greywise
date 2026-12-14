import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { env } from '@/lib/env';

import ru from '../../messages/ru/badges.json' with { type: 'json' };
import uk from '../../messages/uk/badges.json' with { type: 'json' };

import type { Page } from '@playwright/test';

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
    { timeout: 60_000, stdio: 'pipe' },
  );
}

for (const locale of ['ru', 'uk'] as const) {
  test(`${locale} guests do not see a member's task progress`, async ({ page }) => {
    await page.goto(`/${locale}/fans`);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('#club-tasks')).toHaveCount(0);
  });
}

async function checkCards(page: Page, locale: 'ru' | 'uk') {
  const copy = locale === 'ru' ? ru : uk;
  const tasks = page.locator('#club-tasks');
  const cards = tasks.getByRole('article');
  await expect(cards).toHaveCount(3);
  await expect(cards.getByRole('heading', { level: 2 })).toHaveText([
    copy.checklist,
    copy.communityTasks,
    copy.collectionTasks,
  ]);
  for (const card of await cards.all()) {
    await expect(card.getByRole('progressbar')).toHaveAttribute('max', '5');
    const steps = card.getByRole('listitem').getByRole('link');
    await expect(steps).toHaveCount(5);
    const links = await steps.evaluateAll((nodes) =>
      nodes.map((node) => ({
        href: node.getAttribute('href'),
        height: node.getBoundingClientRect().height,
      })),
    );
    for (const link of links) {
      expect(link.href).toMatch(new RegExp(`^/${locale}/`, 'u'));
      expect(link.height).toBeGreaterThanOrEqual(44);
    }
  }
  const controls = tasks.locator('.carousel-controls');
  if ((page.viewportSize()?.width ?? 0) >= 960) {
    await expect(controls).toBeHidden();
    const bounds = await cards.evaluateAll((nodes) =>
      nodes.map((node) => {
        const { top, left } = node.getBoundingClientRect();
        return { top, left };
      }),
    );
    expect(new Set(bounds.map((box) => box.top)).size).toBe(1);
    expect(new Set(bounds.map((box) => box.left)).size).toBe(3);
  } else {
    const next = controls.getByRole('button').last();
    const previous = controls.getByRole('button').first();
    await expect(previous).toBeDisabled();
    await expect(next).toBeEnabled();
    await controls.evaluate((node) =>
      node.scrollIntoView({ block: 'center', behavior: 'instant' }),
    );
    for (const index of [1, 2]) {
      await next.click();
      await expect
        .poll(() =>
          cards.nth(index).evaluate((node) => {
            const bounds = node.getBoundingClientRect();
            return bounds.left >= 0 && bounds.right <= window.innerWidth;
          }),
        )
        .toBe(true);
    }
    await expect(next).toBeDisabled();
    await previous.press('Enter');
    await expect(next).toBeEnabled();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  const result = await new AxeBuilder({ page })
    .include('#club-tasks')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(result.violations).toEqual([]);
}

test('a new member can browse three task cards and see a saved award in both languages', async ({
  page,
  context,
}) => {
  test.skip(
    !/^\/greywiese_(?:[a-z0-9_]+_test|demo_verify)$/u.test(new URL(env.DATABASE_URI).pathname) ||
      !['localhost', '127.0.0.1', '[::1]'].includes(new URL(env.NEXT_PUBLIC_SITE_URL).hostname),
    'Requires a local site and an isolated verification database',
  );
  test.setTimeout(150_000);
  await mkdir('.local', { recursive: true });
  const file = path.resolve('.local', `club-tasks-${randomUUID()}.json`);
  fixture('create-owner', file);
  try {
    const owner = z
      .object({ fanToken: z.string().min(1) })
      .parse(JSON.parse(await readFile(file, 'utf8')));
    await context.addCookies([
      {
        name: 'payload-token',
        value: owner.fanToken,
        url: env.NEXT_PUBLIC_SITE_URL,
        httpOnly: true,
      },
    ]);
    await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'closed'));
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
    await page.goto('/ru/fans');
    const collection = page
      .locator('#club-tasks')
      .getByRole('article')
      .nth(2)
      .getByRole('progressbar');
    await expect(collection).toHaveAttribute('value', '1');
    const toast = page.getByTestId('badge-unlock');
    await toast.getByRole('button', { name: ru.showOnProfile }).click();
    await expect(toast).toHaveCount(0);
    await expect(collection).toHaveAttribute('value', '2');
    await page.reload();
    await expect(collection).toHaveAttribute('value', '2');
    await checkCards(page, 'ru');
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
    await page.goto('/uk/fans');
    await expect(collection).toHaveAttribute('value', '2');
    await checkCards(page, 'uk');
  } finally {
    try {
      fixture('delete', file);
    } finally {
      await rm(file, { force: true });
    }
  }
});

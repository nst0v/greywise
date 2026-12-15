import { execFileSync } from 'node:child_process';
import { readFile, rm } from 'node:fs/promises';

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { locales } from '@/i18n/config';
import { env } from '@/lib/env';

import ru from '../../messages/ru/content.json' with { type: 'json' };
import uk from '../../messages/uk/content.json' with { type: 'json' };

import type { Page } from '@playwright/test';

const copy = { ru, uk };

function members(action: 'create' | 'delete', file: string) {
  execFileSync(
    'env',
    [
      'NODE_ENV=test',
      'PAYLOAD_JOBS_AUTORUN=false',
      process.execPath,
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/chat-fixtures.ts',
      action,
      file,
    ],
    { timeout: 60000, stdio: 'pipe' },
  );
}

const memberTest = test.extend<{ fanPage: Page }>({
  fanPage: async ({ page }, runTest, testInfo) => {
    test.skip(
      new URL(env.DATABASE_URI).pathname !== '/greywiese_demo_verify',
      'Demo database only',
    );
    test.setTimeout(120000);
    const file = testInfo.outputPath('members.json');
    members('create', file);
    try {
      const [fan] = z
        .array(z.object({ cookie: z.string() }))
        .parse(JSON.parse(await readFile(file, 'utf8')));
      const token = fan?.cookie.split(';')[0]?.split('=')[1];
      if (!token) throw new Error('Missing member session');
      await page
        .context()
        .addCookies([{ name: 'payload-token', value: token, url: env.NEXT_PUBLIC_SITE_URL }]);
      await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'closed'));
      await runTest(page);
    } finally {
      try {
        members('delete', file);
      } finally {
        await rm(file, { force: true });
      }
    }
  },
});

memberTest(
  'a post heart follows the saved like across languages and recovers after a failed undo',
  async ({ fanPage: page }) => {
    const post = '/journal/demo-blog-stories#discussion';
    await page.goto('/ru' + post);
    const like = page.locator('#discussion button[aria-pressed]').first();
    const heart = like.locator('[data-reaction="heart"]');
    const hatch = heart.locator('path[pathLength]');
    await expect(like).toHaveAccessibleName(new RegExp(ru.likePost));
    await expect(hatch).toHaveCSS('stroke-dashoffset', '1.05px');
    await expect(heart).toHaveCSS('fill', 'none');
    await expect(heart).toHaveCSS('stroke', 'rgb(58, 86, 23)');
    const total = Number(await like.textContent());
    await like.click();
    await expect(like).toBeEnabled();
    await expect(like).toHaveText(String(total + 1));
    await expect(hatch).toHaveCSS('stroke-dashoffset', '0px');
    await expect(hatch).toHaveCSS('transition-duration', '0.5s');

    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.goto('/uk' + post);
    await expect(like).toHaveAccessibleName(new RegExp(uk.unlikePost));
    await expect(heart).toHaveCSS('stroke', 'rgb(184, 189, 134)');
    await expect(heart).toHaveCSS('transform', 'none');
    await expect(hatch).toHaveCSS('stroke-dashoffset', '0px');
    await page.route(
      '**/api/content/reaction',
      (route) => route.fulfill({ status: 429, json: { error: 'rateLimit' } }),
      { times: 1 },
    );
    await like.press('Enter');
    await expect(page.locator('#discussion').getByRole('alert')).toHaveText(uk.error);
    await expect(like).toHaveAttribute('aria-pressed', 'true');
    await expect(like).toHaveText(String(total + 1));
    await expect(hatch).toHaveCSS('stroke-dashoffset', '0px');
    await like.click();
    await expect(like).toBeEnabled();
    await expect(like).toHaveAttribute('aria-pressed', 'false');
    await expect(like).toHaveText(String(total));
    await expect(hatch).toHaveCSS('stroke-dashoffset', '1.05px');
  },
);

memberTest(
  'a first comment appears immediately for the author and a guest',
  async ({ fanPage: page, browser }) => {
    const path = '/journal/demo-blog-week';
    const body = 'А как появилась первая строчка этой песни?';
    const guest = await browser.newPage({ baseURL: env.NEXT_PUBLIC_SITE_URL });
    try {
      await page.goto('/ru' + path + '#post-comments');
      const panel = page.getByRole('region', { name: ru.postActions });
      const count = panel.getByRole('button', { name: new RegExp(ru.collapseComments) });
      const before = Number(await count.textContent());
      await panel.getByRole('textbox', { name: ru.writeComment }).fill(body);
      await panel.getByRole('button', { name: ru.send, exact: true }).click();
      await expect(panel.getByText(ru.commentSent, { exact: true })).toBeVisible();
      await expect(count).toHaveText(String(before + 1));
      await expect(panel.getByRole('listitem').first()).toContainText(body);
      await guest.goto('/uk' + path);
      const preview = guest.getByRole('region', { name: uk.postActions });
      await expect(preview.getByRole('listitem').first()).toContainText(body);
      await expect(preview.getByRole('button', { name: new RegExp(uk.showComments) })).toHaveText(
        String(before + 1),
      );
    } finally {
      await guest.close();
    }
  },
);

for (const locale of locales) {
  test(
    'post preview, inline conversation and clean share link / ' + locale,
    async ({ page, baseURL }) => {
      const t = copy[locale];
      const path = '/' + locale + '/journal/demo-blog-week';
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'share', { value: undefined });
        Object.defineProperty(navigator, 'clipboard', {
          value: {
            writeText: (url: string) => {
              document.body.dataset.copied = url;
              return Promise.resolve();
            },
          },
        });
        localStorage.setItem('greywiese:chat-mode', 'closed');
      });
      await page.goto(path + '?from=instagram#discussion');
      test.skip(!(await page.locator('[data-demo-site]').count()), 'Demo content only');
      const panel = page.getByRole('region', { name: t.postActions });
      const buttons = panel.getByRole('button');
      await expect(buttons).toHaveCount(3);
      await expect(buttons.nth(0)).toHaveAccessibleName(new RegExp(t.likePost));
      await expect(buttons.nth(0)).toHaveText(/^\d+$/u);
      await expect(buttons.nth(1)).toHaveAccessibleName(new RegExp(t.showComments));
      await expect(buttons.nth(2)).toHaveAccessibleName(t.share);
      const total = Number(await buttons.nth(1).textContent());
      expect(total).toBeGreaterThan(3);
      const comments = panel.getByRole('listitem');
      await expect(comments).toHaveCount(3);
      const audit = await new AxeBuilder({ page })
        .include('#discussion')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      expect(audit.violations).toEqual([]);
      const recent = await comments.allTextContents();
      await expect(panel.getByRole('link')).toHaveCount(0);
      await buttons.nth(1).click();
      await expect(comments).toHaveCount(total);
      expect((await comments.allTextContents()).slice(0, 3)).toEqual(recent);
      await expect(panel.getByRole('link', { name: t.signInToComment })).toHaveAttribute(
        'href',
        '/' + locale + '/auth/login?returnTo=' + encodeURIComponent(path + '#post-comments'),
      );
      await panel.getByRole('button', { name: t.collapseComments }).click();
      await expect(comments).toHaveCount(3);
      await buttons.nth(2).click();
      await expect(panel.getByRole('status')).toHaveText(t.copied);
      await expect(page.locator('body')).toHaveAttribute(
        'data-copied',
        new URL(path, baseURL).href,
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await buttons.nth(0).click();
      await expect(page).toHaveURL(
        '/' + locale + '/auth/login?returnTo=' + encodeURIComponent(path + '#discussion'),
      );
    },
  );
}

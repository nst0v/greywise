import { execFileSync } from 'node:child_process';
import { readFile, rm } from 'node:fs/promises';

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { locales } from '@/i18n/config';
import { env } from '@/lib/env';

import ru from '../../messages/ru/content.json' with { type: 'json' };
import uk from '../../messages/uk/content.json' with { type: 'json' };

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

test('a first comment appears immediately for the author and a guest', async ({
  page,
  browser,
}, testInfo) => {
  test.skip(new URL(env.DATABASE_URI).pathname !== '/greywiese_demo_verify', 'Demo database only');
  test.setTimeout(120000);
  const file = testInfo.outputPath('members.json');
  const path = '/journal/demo-blog-week';
  const body = 'А как появилась первая строчка этой песни?';
  members('create', file);
  const guest = await browser.newPage({ baseURL: env.NEXT_PUBLIC_SITE_URL });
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
    try {
      members('delete', file);
    } finally {
      await rm(file, { force: true });
    }
  }
});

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
      test.skip(!(await page.getByTestId('demo-notice').count()), 'Demo content only');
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

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { locales } from '@/i18n/config';

import ru from '../../messages/ru/content.json' with { type: 'json' };
import uk from '../../messages/uk/content.json' with { type: 'json' };

const copy = { ru, uk };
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

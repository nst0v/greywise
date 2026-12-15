import { expect, test } from '@playwright/test';

import { locales } from '@/i18n/config';

import ru from '../../messages/ru/feed.json' with { type: 'json' };
import uk from '../../messages/uk/feed.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

const copy = { ru, uk };

for (const locale of locales) {
  test(
    locale + ' mobile blog leaves the first story clear and keeps the archive in reach',
    async ({ page }) => {
      const t = copy[locale];
      await page.emulateMedia({
        colorScheme: locale === 'uk' ? 'dark' : 'light',
        reducedMotion: 'reduce',
      });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/' + locale);
      const main = page.getByRole('main');
      const lead = main.locator('article:has(h1)');
      const recent = main.getByRole('region', { name: t.archive, exact: true });
      await expect(main.getByRole('heading', { level: 1 })).toBeVisible();
      test.skip(!(await lead.count()), 'The blog has no open story');
      await expect(page.locator('#chat')).toHaveAttribute('data-chat', 'closed');
      await page.evaluate(() => document.fonts.ready);
      const notice = page.getByTestId('demo-notice');
      for (const [width, height] of [
        [320, 568],
        [360, 740],
        [390, 844],
        [430, 932],
      ] as const) {
        await page.setViewportSize({ width, height });
        if (await notice.isVisible()) {
          await notice.evaluate((node) => window.scrollTo(0, node.getBoundingClientRect().height));
        }
        const read = lead.getByRole('link', { name: t.lead, exact: true });
        await expect(read).toBeInViewport({ ratio: 1 });
        await expect
          .poll(() =>
            page.evaluate(() => {
              const dock = document.getElementById('chat')?.getBoundingClientRect();
              const header = document.querySelector('.site-header')?.getBoundingClientRect();
              const actions = document.querySelector('.header-actions')?.getBoundingClientRect();
              const logo = document.querySelector('.wordmark')?.getBoundingClientRect();
              return Boolean(
                dock &&
                header &&
                actions &&
                logo &&
                dock.top >= header.top &&
                dock.bottom <= header.bottom &&
                dock.left >= logo.right &&
                dock.right <= actions.left + 1 &&
                document.documentElement.scrollWidth <= innerWidth,
              );
            }),
          )
          .toBe(true);
        const cover = lead.locator('.artist-image');
        if (await cover.count()) {
          const target = await cover.evaluate((node) => {
            const box = node.getBoundingClientRect();
            return document
              .elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
              ?.closest('a')
              ?.getAttribute('href');
          });
          expect(target).toBe(await read.getAttribute('href'));
        }
        for (const action of await lead.getByRole('link').all()) {
          await expect(action).toBeInViewport({ ratio: 1 });
          expect(
            await action.evaluate((el) => {
              const box = el.getBoundingClientRect();
              return el.contains(
                document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2),
              );
            }),
          ).toBe(true);
        }
      }
      await expect(recent.locator('article p:visible')).toHaveCount(0);
      await expect(recent.getByRole('link', { name: t.archive, exact: true })).toHaveAttribute(
        'href',
        '/' + locale + '/journal',
      );
      await expect(recent.getByRole('link', { name: t.series, exact: true })).toHaveAttribute(
        'href',
        '/' + locale + '/journal?rubrics=1#series',
      );
      // Simulate a text-only post with a long title without touching CMS content.
      await lead.evaluate((node) => {
        node.removeAttribute('data-photo');
        node.querySelector('.artist-image')?.remove();
        const title = node.querySelector('h1 a');
        if (title) title.textContent = (title.textContent ?? '').repeat(6);
      });
      await page.setViewportSize({ width: 320, height: 568 });
      await expect(lead.locator('h1')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        320,
      );
      await lead.getByRole('link', { name: t.lead, exact: true }).click({ trial: true });
    },
  );

  test(locale + ' mobile blog lets readers open club panels one by one', async ({ page }) => {
    const labels = copy[locale].panels;
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/' + locale);
    const main = page.getByRole('main');
    const heading = main.getByRole('heading', { name: labels.title, exact: true });
    await expect(page.locator('footer')).toBeAttached();
    await expect(main.getByRole('heading', { name: copy[locale].project })).toBeVisible();
    const controls = main.locator('button[aria-controls][aria-expanded]:visible');
    if (await page.locator('footer[data-demo-site]').count()) {
      await expect(controls).toHaveCount(5);
    }
    test.skip(!(await controls.count()), 'No club items to preview');
    await expect(heading).toBeVisible();
    for (const button of await controls.all()) {
      await expect(button).toHaveAttribute('aria-expanded', 'false');
      expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      const contentId = await button.getAttribute('aria-controls');
      const body = main.locator(`[id="${contentId}"]`);
      await expect(body).toBeHidden();
      await button.click();
      await expect(button).toHaveAttribute('aria-expanded', 'true');
      await expect(body.locator('section').first()).toBeVisible();
      await expect(body.getByRole('link').first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        390,
      );
      await button.press('Enter');
      await expect(body).toBeHidden();
      await expect(button).toBeFocused();
    }
    const questions = main.getByRole('button', { name: labels.questions, exact: true });
    if (await questions.isVisible()) {
      await page.goto('/' + locale + '#questions');
      await expect(questions).toHaveAttribute('aria-expanded', 'true');
      await expect(main.locator('#questions')).toBeInViewport();
      await expectAccessible(page);
    }
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(controls).toHaveCount(0);
    await expect(heading).toBeHidden();
    for (const section of await main.locator('div[id] > section').all()) {
      await expect(section).toBeVisible();
    }
  });
}

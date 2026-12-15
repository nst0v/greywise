import { expect, test } from '@playwright/test';

import { locales } from '@/i18n/config';
import { series } from '@/modules/feed/series';

import ru from '../../messages/ru/feed.json' with { type: 'json' };
import uk from '../../messages/uk/feed.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

const copy = { ru, uk };
for (const locale of locales) {
  test(locale + ' blog video icons stay on the first line when titles wrap', async ({ page }) => {
    await page.goto('/' + locale);
    // Both sections arrive in the same streamed response, after the opening post.
    await expect(
      page.getByRole('heading', { name: copy[locale].project, exact: true }),
    ).toBeVisible();
    const videos = page.getByRole('button', { name: copy[locale].panels.video, exact: true });
    if (await videos.isVisible()) await videos.click();
    const section = page.locator('main section').filter({
      has: page.getByRole('heading', { name: copy[locale].watch, exact: true }),
    });
    test.skip(!(await section.count()), 'No videos on the home page');
    const captions = section.locator('a[href^="/' + locale + '/watch/"] > span');
    await expect(captions.first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const positions = await captions.evaluateAll((items) =>
      items.map((item, index) => {
        const title = item.querySelector('span');
        const icon = item.querySelector('svg');
        if (!title || !icon) throw new Error('Missing video caption or icon');
        // Vary the title length even if the latest videos have equally short names.
        if (index === 0) title.textContent = (title.textContent + ' ').repeat(8);
        const box = icon.getBoundingClientRect();
        const firstLine =
          title.getBoundingClientRect().top + parseFloat(getComputedStyle(title).lineHeight) / 2;
        return { center: box.top + box.height / 2, firstLine };
      }),
    );
    for (const { center, firstLine } of positions) {
      expect(Math.abs(center - firstLine)).toBeLessThan(1);
      expect(center).toBeCloseTo(positions[0]?.center ?? 0, 0);
    }
  });

  test(
    locale + ' fans can read the lead once or jump directly to its comments',
    async ({ page, isMobile }) => {
      const t = copy[locale];
      if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
      await page.goto('/' + locale);
      const opening = page.locator('main article').filter({ has: page.locator('h1') });
      test.skip(!(await opening.count()), 'No open story');
      const read = opening.getByRole('link', { name: t.lead, exact: true });
      const href = await read.getAttribute('href');
      if (!href) throw new Error('Missing story link');
      await expect(opening.locator('h1 a')).toHaveAttribute('href', href);
      await expect(
        page.getByRole('region', { name: t.archive, exact: true }).locator(`a[href="${href}"]`),
      ).toHaveCount(0);
      for (const link of await opening.getByRole('link').all()) {
        const box = await link.boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(44);
        expect(box?.width).toBeGreaterThanOrEqual(44);
      }
      const discuss = opening.getByRole('link', { name: t.discuss, exact: true });
      if (await discuss.count()) {
        await expect(discuss).toHaveAttribute('href', href + '#post-comments');
        if (isMobile) {
          await page.evaluate(() => document.fonts.ready);
          await expect(discuss).toBeInViewport({ ratio: 1 });
          await discuss.tap();
        } else await discuss.press('Enter');
        await expect(page).toHaveURL(href + '#post-comments');
        await expect(page.locator('[aria-controls="post-comments"]')).toHaveAttribute(
          'aria-expanded',
          'true',
        );
        await expect(page.locator('#post-comments')).toBeInViewport();
      }
    },
  );
  test(
    locale + ' fan blog opens on a story, keeps chat visible, and reaches the series archive',
    async ({ page }) => {
      const t = copy[locale];
      await page.goto('/' + locale);
      const main = page.getByRole('main');
      await expect(main.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(main.getByRole('heading', { level: 1 })).toBeInViewport();
      await expect(main.getByRole('link', { name: t.ask, exact: true }).first()).toHaveAttribute(
        'href',
        '/' + locale + '/questions#ask',
      );
      await expect(page.locator('[data-chat]')).toBeVisible();
      const lead = main.getByRole('link', { name: t.lead, exact: true });
      if (await lead.count()) {
        await expect(lead).toBeInViewport();
        await expect(lead).toHaveAttribute('href', new RegExp('^/' + locale + '/journal/'));
        await expect(main.locator('article').first().locator('p').first()).toBeInViewport();
      } else {
        await expect(main.getByText(t.empty)).toBeVisible();
      }
      await expectAccessible(page);
      await main.getByRole('link', { name: t.series, exact: true }).click();
      const filters = page.getByRole('navigation', { name: t.series, exact: true });
      await expect(filters.getByRole('link')).toHaveCount(Object.keys(series).length);
      const stories = filters.getByRole('link', { name: series.stories[locale] });
      await stories.click();
      await expect(stories).toHaveAttribute('aria-current', 'page');
      await expect(page).toHaveURL(new RegExp('/' + locale + '/journal[?]series=stories$'));
      await expect(page.locator('[data-chat]')).toBeVisible();
      for (const entry of await page.getByRole('main').locator('article').all())
        await expect(entry).toContainText(series.stories[locale]);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
    },
  );
}

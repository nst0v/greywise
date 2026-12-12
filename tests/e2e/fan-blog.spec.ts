import { expect, test } from '@playwright/test';

import { locales } from '@/i18n/config';
import { series } from '@/modules/feed/series';

import ru from '../../messages/ru/feed.json' with { type: 'json' };
import uk from '../../messages/uk/feed.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

const copy = { ru, uk };
for (const locale of locales) {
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

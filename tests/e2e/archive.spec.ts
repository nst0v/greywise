import { expect, test } from '@playwright/test';

import { locales } from '@/i18n/config';
import { formats, series } from '@/modules/feed/series';

import ruContent from '../../messages/ru/content.json' with { type: 'json' };
import ru from '../../messages/ru/feed.json' with { type: 'json' };
import ukContent from '../../messages/uk/content.json' with { type: 'json' };
import uk from '../../messages/uk/feed.json' with { type: 'json' };

for (const locale of locales) {
  test(`${locale} journal keeps search and topics together across client navigations`, async ({
    page,
    isMobile,
  }) => {
    const feed = { ru, uk }[locale];
    const copy = locale === 'ru' ? ruContent : ukContent;
    const journal = `/${locale}/journal`;
    if (isMobile) await page.setViewportSize({ width: locale === 'ru' ? 390 : 320, height: 844 });
    if (locale === 'uk') await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.goto(journal);
    const main = page.getByRole('main');
    const heading = main.getByRole('heading', { level: 1 });
    const field = main.getByRole('searchbox', { name: copy.search });
    const topics = main.getByRole('navigation', { name: feed.topics });
    await expect(field).toBeVisible();
    await expect(topics.getByRole('link')).toHaveCount(Object.keys(formats).length + 1);
    await page.evaluate(() => document.fonts.ready);
    const title = await heading.evaluate((el) => {
      const { right, bottom } = el.getBoundingClientRect();
      return { right, bottom };
    });
    const search = await field.evaluate((el) => {
      const { left, top } = el.getBoundingClientRect();
      return { left, top };
    });
    expect(search.left).toBeGreaterThan(title.right);
    expect(search.top).toBeLessThan(title.bottom);
    const buttons = await topics.getByRole('link').evaluateAll((links) =>
      links.map((link) => {
        const { width, height, right } = link.getBoundingClientRect();
        return width >= 44 && height >= 44 && right <= window.innerWidth;
      }),
    );
    expect(buttons.every(Boolean)).toBe(true);
    const requests: string[] = [];
    page.on('request', (request) => {
      if (request.isNavigationRequest() && request.frame() === page.mainFrame())
        requests.push(request.url());
    });
    const photos = topics.getByRole('link', { name: formats.photo[locale] });
    await photos.click();
    await expect(photos).toHaveAttribute('aria-current', 'page');
    await field.fill('photo 42');
    await field.press('Enter');
    await expect(page).toHaveURL(`${journal}?format=photo&q=photo+42`);
    await expect(field).toHaveValue('photo 42');
    await expect(photos).toHaveAttribute('aria-current', 'page');
    const summary = main.locator('summary').filter({ hasText: feed.series });
    await summary.press('Enter');
    const stories = main.getByRole('link', { name: series.stories[locale], exact: true });
    await stories.click();
    await expect(stories).toHaveAttribute('aria-current', 'page');
    await expect(field).toHaveValue('');
    await page.goBack();
    await expect(field).toHaveValue('photo 42');
    expect(requests).toEqual([]);
  });
}

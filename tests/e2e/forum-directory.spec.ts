import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/forum.json' with { type: 'json' };
import uk from '../../messages/uk/forum.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

for (const [locale, copy] of [
  ['ru', ru],
  ['uk', uk],
] as const) {
  test(`${locale} forum opens a discussion from its whole row and retains section filters`, async ({
    page,
  }) => {
    await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'closed'));
    await page.goto('/' + locale + '/community');
    const main = page.getByRole('main');
    const menu = main.getByRole('navigation', { name: copy.categories });
    const toggle = menu.locator('button[aria-expanded]');
    const filter = main.getByRole('combobox', { name: copy.filter });
    const language = main.getByRole('combobox', { name: copy.language });
    await expect(filter).toBeVisible();
    await expect(filter.locator('option[value="mine"],option[value="followed"]')).toHaveCount(0);
    const topic = main.locator('a[href*="/community/t/"]').first();
    const empty = main.getByText(copy.empty, { exact: true });
    await expect(topic.or(empty)).toBeVisible();
    test.skip(await empty.isVisible(), 'Requires public topics');
    await expect(topic).toBeInViewport();
    await expect(main.getByRole('link', { name: copy.signInToStart })).toHaveAttribute(
      'href',
      /returnTo=/u,
    );
    const href = await topic.getAttribute('href');
    const heading = await topic.innerText();
    expect(href).toBeTruthy();
    const row = main
      .getByRole('listitem')
      .filter({ has: page.locator('a[href*="/community/t/"]') })
      .first();
    const rect = await row.boundingBox();
    if (!rect) throw new Error('Missing topic row');
    await row.click({ position: { x: rect.width - 18, y: rect.height / 2 } });
    await expect(page).toHaveURL(new URL(href ?? '', page.url()).href);
    await expect(main.getByRole('heading', { level: 1 })).toHaveText(heading);
    await main.getByRole('link', { name: copy.title, exact: true }).click();
    await filter.selectOption('hot');
    await language.selectOption('ru');
    if (await toggle.isVisible()) await toggle.click();
    const category = menu.locator('a[href*="/community/news"]');
    await expect(category).toHaveAttribute('href', /\/news\?filter=hot&language=ru$/u);
    await category.click();
    await expect(page).toHaveURL(/\/community\/news\?filter=hot&language=ru$/u);
    await expect(filter).toHaveValue('hot');
    await expect(language).toHaveValue('ru');
    await expect(category).toHaveAttribute('aria-current', 'page');
    await expect(topic).toBeVisible();
    await expect(page).toHaveTitle(/\S/u);
    await page.evaluate(() => (document.documentElement.dataset.theme = 'dark'));
    await expectAccessible(page);
    const query = main.getByRole('searchbox', { name: copy.search });
    await query.fill('кадр');
    await query.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=/u);
    await expect(main.getByRole('searchbox')).toHaveValue('кадр');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

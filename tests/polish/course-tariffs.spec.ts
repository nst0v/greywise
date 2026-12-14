import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/courses.json' with { type: 'json' };
import uk from '../../messages/uk/courses.json' with { type: 'json' };
import { presentationStorageKey } from '../../src/modules/presentation/visits';

import type { Locator } from '@playwright/test';

async function expectAlignedTariffs(cards: Locator, mobile: boolean) {
  await cards.page().evaluate(() => document.fonts.ready);
  for (const selector of ['.blog-tariff__price', '.blog-tariff__monthly span']) {
    await expect(cards.first().locator(selector)).toHaveCSS(
      'font-variant-numeric',
      'lining-nums tabular-nums',
    );
  }
  const selectors = [
    '.blog-tariff__price',
    '.blog-tariff__price + p',
    '.blog-tariff__tax',
    '.blog-tariff__monthly span',
    '.blog-tariff__actions > button:last-child',
  ];
  if (!mobile) selectors.push('ul');
  for (const selector of selectors) {
    const tops = await cards
      .locator(selector)
      .evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().top));
    expect(tops, selector).toHaveLength(3);
    expect(Math.max(...tops) - Math.min(...tops), selector).toBeLessThan(1);
  }
}

for (const locale of ['ru', 'uk'] as const) {
  test(`${locale} readers compare the blog tariffs and choose the correct test quote`, async ({
    page,
  }) => {
    const t = locale === 'ru' ? ru : uk;
    const mobile = (page.viewportSize()?.width ?? 1280) < 960;
    await page.addInitScript((key) => {
      localStorage.setItem(key, JSON.stringify({ welcomed: true, firstPostDismissed: true }));
    }, presentationStorageKey);
    await page.goto(`/${locale}/courses#tariffs`);
    const section = page.getByRole('region', { name: t.title, exact: true });
    const cards = section.locator('article');
    const tabs = section.getByRole('group');
    await expect(section.locator('.blog-tariffs__cards')).toHaveAttribute('data-ready', 'true');
    await expect(cards).toHaveCount(3);
    await expect(section.locator('.blog-tariff__price')).toHaveText(['600 €', '800 €', '1000 €']);
    await expect(section.locator('.blog-tariff__monthly span')).toHaveText([
      /100\s€ \/ 10.000\s₽/u,
      /133\s€ \/ 13.333\s₽/u,
      /167\s€ \/ 16.667\s₽/u,
    ]);
    await expect(section.locator('.blog-tariff__portrait span')).toHaveText([t.limited, t.limited]);
    await expect(cards.first().locator('s')).toHaveCount(9);
    await expect(cards.nth(1).locator('s')).toHaveCount(2);
    await expect(cards.last().locator('s')).toHaveCount(0);
    await expect(cards.last().locator('.blog-tariff__actions button')).toBeDisabled();
    await expect(cards.last().locator('.blog-tariff__actions')).toHaveText(t.soldOut);
    await expectAlignedTariffs(cards, mobile);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const group = cards.nth(1);
    if (mobile) {
      await expect(tabs.getByRole('button', { name: t.group })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await expect(section.getByRole('article')).toHaveCount(1);
      await expect(section.locator('article:not([inert])')).toHaveCount(1);
      await expect(group).not.toHaveAttribute('inert');
      await tabs.getByRole('button', { name: t.group }).press('End');
      await expect(cards.last()).not.toHaveAttribute('inert');
      await tabs.getByRole('button', { name: t.personal }).press('ArrowLeft');
      await expect(group).not.toHaveAttribute('inert');
    } else {
      await expect(tabs).toBeHidden();
      await group.locator('.tariff-feature__help').first().hover();
      await expect(section.getByRole('tooltip')).toBeVisible();
      await page.keyboard.press('Escape');
    }
    await expect
      .poll(() => group.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
    const rows = group.locator('.tariff-feature button');
    await rows.first().click();
    await expect(section.getByRole('tooltip')).toContainText('9');
    await rows.nth(3).click();
    await expect(section.getByRole('tooltip')).toContainText('5');
    await page.keyboard.press('Escape');
    await expect(section.getByRole('tooltip')).toHaveCount(0);
    const { violations } = await new AxeBuilder({ page })
      .include('#tariffs')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(violations).toEqual([]);
    const dialog = page.getByRole('dialog');
    await group.getByRole('button', { name: t.installment, exact: true }).click();
    await expect(dialog).toContainText(t.installmentNotice);
    await expect(dialog).toContainText('13.333');
    await page.keyboard.press('Escape');
    await group.getByRole('button', { name: t.buy, exact: true }).click();
    await expect(dialog).toContainText(t.chooseCurrency);
    const choice = dialog.getByRole('link', { name: '80.000 ₽' });
    const url = new URL((await choice.getAttribute('href')) ?? '', page.url());
    expect(url.pathname).toBe(`/${locale}/auth/login`);
    expect(url.searchParams.get('returnTo')).toMatch(
      new RegExp(
        `^/${locale}/checkout\\?kind=course&productId=[1-9]\\d*&currency=RUB&tariff=[a-z0-9-]+$`,
        'u',
      ),
    );
    await choice.click();
    await expect(page).toHaveURL(url.href);
    await page.goto(`/${locale}/courses/blog-kotoryy-smog#course-plans`);
    await expect(section).toBeVisible();
    await expect(group.locator('li').last()).toContainText(
      locale === 'ru' ? '3 месяца' : '3 місяці',
    );
    await expect(page.locator('.content-sticky-cta')).toHaveCount(0);
    await expectAlignedTariffs(cards, mobile);
  });
}

import { expect, test } from '@playwright/test';

import shop from '../../messages/uk/shop.json' with { type: 'json' };

test('quick search submits the entered text and closes without reloading the document', async ({
  page,
}) => {
  await page.goto('/ru/community');
  const started = await page.evaluate(() => performance.timeOrigin);
  await page.locator('.header-actions summary').click();
  const search = page.getByRole('banner').getByRole('searchbox');
  const query = 'кадр в окне';
  await search.fill(query);
  await search.press('Enter');
  await expect(page).toHaveURL(
    (url) => url.pathname === '/ru/search' && url.searchParams.get('q') === query,
  );
  await expect(page.getByRole('main').getByRole('searchbox')).toHaveValue(query);
  await expect(search).toBeHidden();
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(started);
});

test('catalog filters accept the first selection after slow script loading', async ({ page }) => {
  const sort = page.getByRole('combobox', { name: shop.sort, exact: true });
  const open = page.getByRole('button', { name: shop.filters, exact: true });
  let releaseScripts: (() => void) | undefined;
  const scripts = new Promise<void>((resolve) => {
    releaseScripts = resolve;
  });
  await page.route('**/_next/static/chunks/**', async (route) => {
    if (route.request().resourceType() === 'script') await scripts;
    await route.continue();
  });
  try {
    await page.goto('/uk/shop?size=M', { waitUntil: 'commit' });
    await expect(sort).toBeDisabled();
    await expect(open).toBeDisabled();
  } finally {
    releaseScripts?.();
  }
  await expect(open).toBeEnabled();
  await sort.selectOption('priceAsc');
  await expect(page).toHaveURL(
    ({ searchParams }) =>
      searchParams.get('sort') === 'priceAsc' && searchParams.get('size') === 'M',
  );
  await expect(sort).toHaveValue('priceAsc');
  const controls = await sort.evaluate((node) => {
    const filter = node.closest('header')?.querySelector('button');
    return [filter?.offsetHeight, node.parentElement?.offsetHeight];
  });
  expect(controls[0]).toBe(controls[1]);
});

test('catalog filters keep validation and restore the selection through browser history', async ({
  page,
}) => {
  await page.goto('/uk/shop?currency=UAH');
  const started = await page.evaluate(() => performance.timeOrigin);
  const sort = page.getByRole('combobox', { name: shop.sort, exact: true });
  const open = page.getByRole('button', { name: shop.filters, exact: true });
  const dialog = page.getByRole('dialog', { name: shop.filters });
  const min = dialog.getByRole('spinbutton', { name: shop.minPrice });
  const max = dialog.getByRole('spinbutton', { name: shop.maxPrice });
  const apply = dialog.getByRole('button', { name: shop.filter, exact: true });
  await sort.selectOption('priceAsc');
  await expect(page).toHaveURL((url) => url.searchParams.get('sort') === 'priceAsc');
  const sorted = page.url();

  await open.click();
  await min.fill('-1');
  await apply.click();
  await expect(dialog.locator('input:invalid')).toHaveAttribute('name', 'min');
  await min.fill('12.50');
  await max.fill('10');
  await apply.click();
  await expect(dialog.getByRole('alert')).toHaveText(shop.invalidRange);
  await expect(page).toHaveURL(sorted);
  await max.fill('3000');
  await apply.click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(
    ({ searchParams }) =>
      searchParams.get('min') === '12.5' &&
      searchParams.get('max') === '3000' &&
      searchParams.get('sort') === 'priceAsc' &&
      searchParams.get('currency') === 'UAH',
  );
  const filtered = page.url();

  await open.click();
  await dialog.getByRole('button', { name: shop.reset, exact: true }).click();
  await expect(min).toHaveValue('');
  await expect(max).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
  await expect(page).toHaveURL(filtered);

  await page.getByRole('link', { name: shop.reset, exact: true }).click();
  await expect(page).toHaveURL(sorted);
  await page.goBack();
  await expect(page).toHaveURL(filtered);
  await expect(sort).toHaveValue('priceAsc');
  await open.click();
  await expect(min).toHaveValue('12.5');
  await expect(max).toHaveValue('3000');
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(started);
});

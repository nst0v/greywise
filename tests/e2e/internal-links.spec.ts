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

test('catalog filters keep validation and restore the selection through browser history', async ({
  page,
}) => {
  await page.goto('/uk/shop');
  const started = await page.evaluate(() => performance.timeOrigin);
  const form = page.locator('main form[action="/uk/shop"]');
  const sort = form.getByRole('combobox', { name: shop.sort, exact: true });
  const price = form.getByRole('spinbutton', { name: shop.minPrice });
  const apply = form.getByRole('button', { name: shop.filter });
  await sort.selectOption('priceAsc');
  await price.fill('-1');
  await apply.click();
  await expect(form.locator('input:invalid')).toHaveAttribute('name', 'min');
  await expect(page).toHaveURL('/uk/shop');
  await price.fill('12.50');
  await apply.click();
  await expect(page).toHaveURL(
    (url) => url.searchParams.get('sort') === 'priceAsc' && url.searchParams.get('min') === '12.50',
  );
  await form.getByRole('link', { name: shop.reset }).click();
  await expect(page).toHaveURL('/uk/shop');
  await expect(sort).toHaveValue('newest');
  await expect(price).toHaveValue('');
  await page.goBack();
  await expect(sort).toHaveValue('priceAsc');
  await expect(price).toHaveValue('12.50');
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(started);
});

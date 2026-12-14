import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { env } from '@/lib/env';

import paymentCopy from '../../messages/ru/payments.json' with { type: 'json' };
import ru from '../../messages/ru/shop.json' with { type: 'json' };
import uk from '../../messages/uk/shop.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

import type { BrowserContext, Page } from '@playwright/test';

const fixtureSchema = z.object({
  category: z.number(),
  users: z.array(z.object({ id: z.number(), cookie: z.string() })),
  products: z.array(
    z.object({ id: z.number(), slug: z.string(), sku: z.string(), drop: z.boolean() }),
  ),
  promo: z.object({ code: z.string() }),
});
let fixture: z.infer<typeof fixtureSchema>;
let checkoutEnabled = false;
const fixtureFile = path.resolve('.local', `shop-e2e-${randomUUID()}.json`);

function fixtureCommand(action: 'create' | 'delete') {
  execFileSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/shop-fixtures.ts',
      action,
      fixtureFile,
    ],
    {
      timeout: 60000,
      stdio: 'pipe',
      env: {
        NODE_ENV: 'test',
        DATABASE_URI: env.DATABASE_URI,
        NEXT_PUBLIC_SITE_URL: env.NEXT_PUBLIC_SITE_URL,
        REDIS_URL: env.REDIS_URL,
        PAYLOAD_SECRET: env.PAYLOAD_SECRET,
        PAYLOAD_JOBS_AUTORUN: 'false',
      },
    },
  );
}
function product(drop: boolean) {
  const found = fixture.products.find((row) => row.drop === drop);
  if (!found) throw new Error('Missing shop product fixture.');
  return found;
}
async function login(context: BrowserContext, index: number) {
  const value = fixture.users[index]?.cookie.split(';')[0]?.split('=')[1];
  if (!value) throw new Error('Missing shop session fixture.');
  await context.addCookies([{ name: 'payload-token', value, url: env.NEXT_PUBLIC_SITE_URL }]);
}
const money = (amount: number) =>
  new Intl.NumberFormat('ru', { style: 'currency', currency: 'EUR' }).format(amount / 100);

test.beforeAll(async ({ request }) => {
  test.setTimeout(90000);
  fixtureCommand('create');
  fixture = fixtureSchema.parse(JSON.parse(await readFile(fixtureFile, 'utf8')));
  checkoutEnabled = (await request.get('/api/shop/cart?locale=ru&currency=EUR')).status() !== 404;
});
test.afterAll(async () => {
  test.setTimeout(90000);
  try {
    if (fixture) fixtureCommand('delete');
  } finally {
    await rm(fixtureFile, { force: true });
  }
});
test.setTimeout(90000);
test.use({ extraHTTPHeaders: { origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin } });

for (const [locale, copy] of [
  ['ru', ru],
  ['uk', uk],
] as const) {
  test(`${locale} showcase collects interest and closes every shop checkout path`, async ({
    page,
    request,
  }) => {
    test.skip(checkoutEnabled, 'Run against the default shopCheckout:false build.');
    const item = product(false);
    await page.goto(`/${locale}/shop/p/${item.slug}`);
    await expect(page.getByText(copy.showcase, { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: copy.cart, exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: copy.add, exact: true })).toHaveCount(0);
    await page
      .getByRole('button', { name: copy.comingSoon, exact: true })
      .filter({ visible: true })
      .first()
      .click();
    await page
      .getByRole('textbox', { name: copy.email, exact: true })
      .fill(`shop-interest-${randomUUID()}@example.invalid`);
    await page.getByRole('checkbox', { name: copy.interestConsent, exact: true }).check();
    await page.getByRole('button', { name: copy.send, exact: true }).click();
    await expect(page.getByText(copy.interestSaved, { exact: true })).toBeVisible();
    await expectAccessible(page);
    for (const pathname of [
      `/${locale}/shop/cart`,
      `/${locale}/shop/checkout`,
      `/${locale}/shop/orders`,
      `/${locale}/cart`,
      `/${locale}/orders`,
    ])
      expect((await request.get(pathname)).status()).toBe(404);
    for (const action of ['cart', 'checkout', 'cancel', 'quote'])
      expect((await request.post(`/api/shop/${action}`, { data: {} })).status()).toBe(404);
  });
}

test('editorial catalog filters and product gallery fit a phone', async ({ page }) => {
  await page.goto('/uk/shop');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(uk.catalogTitle);
  await page.getByRole('button', { name: uk.filters, exact: true }).click();
  const filters = page.getByRole('dialog', { name: uk.filters });
  await filters.getByText('M', { exact: true }).click();
  await expect(filters.getByRole('radio', { name: 'M', exact: true })).toBeChecked();
  await filters.getByRole('button', { name: uk.filter, exact: true }).click();
  await expect(filters).toBeHidden();
  await expect(page).toHaveURL((url) => url.searchParams.get('size') === 'M');
  await page.getByRole('combobox', { name: uk.sort, exact: true }).selectOption('priceAsc');
  await expect(page).toHaveURL(
    (url) => url.searchParams.get('size') === 'M' && url.searchParams.get('sort') === 'priceAsc',
  );
  await page.goto(`/uk/shop/p/${product(false).slug}`);
  await expect(
    page
      .getByRole('region', { name: uk.gallery })
      .getByRole('img', { name: 'Тестова футболка на оливковому тлі' }),
  ).toBeVisible();
  await page.getByRole('button', { name: uk.sizeGuide, exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: uk.close, exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await expectAccessible(page);
});

test('a price chip clears one constraint and keeps the selected category and currency', async ({
  page,
}) => {
  await page.goto(`/ru/shop?category=${fixture.category}&page=2`);
  await page.getByRole('button', { name: ru.filters, exact: true }).click();
  const panel = page.getByRole('dialog', { name: ru.filters });
  await expectAccessible(page);
  await panel.getByText('UAH', { exact: true }).click();
  await panel.getByRole('checkbox', { name: ru.inStock }).check();
  await panel.getByRole('spinbutton', { name: ru.maxPrice }).fill('1000');
  await panel.getByRole('button', { name: ru.filter }).click();
  await expect(page.getByRole('heading', { name: ru.noProducts })).toBeVisible();
  await expect(page).toHaveURL(({ searchParams }) => !searchParams.has('page'));
  const selected = page.getByRole('navigation', { name: ru.filters });
  await selected.getByRole('link').filter({ hasText: ru.maxPrice }).click();
  await expect(page).toHaveURL(
    ({ searchParams }) =>
      searchParams.get('category') === String(fixture.category) &&
      searchParams.get('currency') === 'UAH' &&
      searchParams.get('inStock') === '1' &&
      !searchParams.has('max'),
  );
  const items = page.getByTestId('shop-catalog').getByRole('article');
  await expect(items).toHaveCount(2);
  await expect(page.locator('main header [role="status"]')).toHaveText('2 товара');
  await expect(items.first().locator('h2 + p')).toContainText('UAH');
  await expectAccessible(page);
  if (!checkoutEnabled) {
    const item = items.first();
    const title = await item.getByRole('heading').innerText();
    await item.getByRole('button', { name: ru.remindAbout.replace('{title}', title) }).click();
    await expect(page.getByRole('dialog', { name: ru.interestTitle })).toContainText(title);
    await page.keyboard.press('Escape');
  }
  await items.first().getByRole('heading').click();
  await expect(page).toHaveURL(
    ({ pathname, searchParams }) =>
      pathname.startsWith('/ru/shop/p/') && searchParams.get('currency') === 'UAH',
  );
});

test('guest cart survives login, keeps its currency and updates quantities', async ({ page }) => {
  test.skip(!checkoutEnabled, 'Requires shopCheckout:true.');
  await page.goto(`/ru/shop/p/${product(false).slug}`);
  const added = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/shop/cart') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: ru.add, exact: true }).filter({ visible: true }).click();
  expect((await added).status()).toBe(200);
  await expect(
    page.getByRole('button', { name: ru.added, exact: true }).filter({ visible: true }),
  ).toBeVisible();
  expect(
    (await page.context().cookies()).some(
      (cookie) => cookie.name === 'greywiese-cart' && cookie.httpOnly,
    ),
  ).toBe(true);
  await login(page.context(), 0);
  await page.goto('/ru/shop/cart');
  await expect(
    page.getByText(ru.currencyLock.replace('{currency}', 'EUR'), { exact: true }),
  ).toBeVisible();
  const quantity = page.getByRole('spinbutton', { name: /Количество/u });
  await quantity.fill('2');
  await quantity.blur();
  await expect(quantity).toHaveValue('2');
  const wrongCurrency = await page.request.post('/api/shop/cart', {
    data: {
      productId: product(false).id,
      sku: product(false).sku,
      qty: 1,
      operation: 'add',
      locale: 'ru',
      currency: 'UAH',
    },
  });
  expect(wrongCurrency.status()).toBe(409);
  await page.reload();
  await expect(quantity).toHaveValue('2');
  await page.getByRole('button', { name: ru.remove, exact: true }).click();
  await expect(page.getByRole('heading', { name: ru.emptyCart, exact: true })).toBeVisible();
});

test('VIP buys the early drop with FakeProvider and a promo while a fan must wait', async ({
  page,
  browser,
}) => {
  test.skip(!checkoutEnabled, 'Requires shopCheckout:true.');
  const drop = product(true);
  const fan = await browser.newContext();
  try {
    await login(fan, 0);
    const fanPage = await fan.newPage();
    await fanPage.goto(`/ru/shop/p/${drop.slug}`);
    await expect(fanPage.getByText(ru.dropOpens, { exact: true })).toBeVisible();
    await expect(fanPage.getByRole('button', { name: ru.add, exact: true })).toHaveCount(0);
    const prepared = await fan.request.post('/api/shop/cart', {
      headers: { origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin },
      data: {
        productId: drop.id,
        sku: drop.sku,
        qty: 1,
        currency: 'EUR',
        locale: 'ru',
        operation: 'add',
      },
    });
    expect(prepared.ok()).toBe(true);
    const earlyAttempt = await fan.request.post('/api/shop/checkout', {
      headers: { origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin },
      data: {
        currency: 'EUR',
        locale: 'ru',
        idempotencyKey: randomUUID(),
        contact: { name: 'Участник из примера', email: 'fan-check@example.invalid' },
        shippingMethod: 'pickup',
        consent: true,
        acceptPriceChanges: false,
      },
    });
    expect(earlyAttempt.ok()).toBe(false);
    expect(((await earlyAttempt.json()) as { error?: string }).error).toBe('drop');
  } finally {
    await fan.close();
  }
  await login(page.context(), 1);
  await page.goto(`/ru/shop/p/${drop.slug}`);
  await expect(page.getByText(ru.vipEarly, { exact: true })).toBeVisible();
  await expect(page.getByText(money(2400), { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: ru.add, exact: true }).filter({ visible: true }).click();
  await expect(
    page.getByRole('button', { name: ru.added, exact: true }).filter({ visible: true }),
  ).toBeVisible();
  await page.goto('/ru/shop/checkout');
  await page.getByRole('textbox', { name: ru.name, exact: true }).fill('Участник из примера');
  await page
    .getByRole('textbox', { name: ru.email, exact: true })
    .fill('shop-buyer@example.invalid');
  await page.getByRole('textbox', { name: ru.promoCode, exact: true }).fill(fixture.promo.code);
  await page.getByRole('button', { name: ru.applyPromo, exact: true }).click();
  await expect(page.getByText(money(2160), { exact: true })).toBeVisible();
  await page.locator('input[name="consent"]').check();
  await expectAccessible(page);
  await page.getByRole('button', { name: ru.pay, exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/checkout\/fake\/\d+/u, { timeout: 20000 });
  await page.getByRole('button', { name: paymentCopy.simulateSuccess, exact: true }).click();
  await expect(page.getByRole('link', { name: ru.openOrder, exact: true })).toBeVisible({
    timeout: 20000,
  });
  await page.getByRole('link', { name: ru.openOrder, exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/shop\/orders\/\d+/u);
  await expect(page.getByText(ru.status.paid, { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: ru.cancel, exact: true }).click();
  await expect(
    page
      .getByText(ru.status.canceled, { exact: true })
      .or(page.getByText(ru.status.refunded, { exact: true }))
      .first(),
  ).toBeVisible();
});

async function measureLcp(page: Page, pathname: string) {
  await page.addInitScript(() => {
    Reflect.set(window, 'shopLcp', 0);
    new PerformanceObserver((entries) => {
      for (const entry of entries.getEntries()) Reflect.set(window, 'shopLcp', entry.startTime);
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  });
  await page.goto(pathname);
  await page.waitForLoadState('networkidle');
  return z
    .number()
    .positive()
    .parse(await page.evaluate(() => Reflect.get(window, 'shopLcp')));
}

test('390px product and checkout LCP stay below 2.5 seconds on throttled 4G', async ({
  browser,
  request,
}, info) => {
  test.skip(
    !checkoutEnabled || info.project.name !== 'mobile-chromium',
    'Measure the enabled production build once on mobile.',
  );
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    extraHTTPHeaders: { origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin },
  });
  try {
    await login(context, 1);
    const item = product(false);
    await context.request.post('/api/shop/cart', {
      data: {
        productId: item.id,
        sku: item.sku,
        qty: 1,
        currency: 'EUR',
        locale: 'ru',
        operation: 'set',
      },
    });
    const paths = [`/ru/shop/p/${item.slug}`, '/ru/shop/checkout'];
    const measurements: { path: string; lcpMs: number[]; medianMs: number }[] = [];
    for (const pathname of paths) {
      await request.get(pathname);
      const samples: number[] = [];
      for (let run = 0; run < 3; run++) {
        const page = await context.newPage();
        const cdp = await context.newCDPSession(page);
        await cdp.send('Network.enable');
        await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
        await cdp.send('Network.emulateNetworkConditions', {
          offline: false,
          latency: 150,
          downloadThroughput: (1600 * 1024) / 8,
          uploadThroughput: (750 * 1024) / 8,
          connectionType: 'cellular4g',
        });
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        samples.push(await measureLcp(page, pathname));
        await page.close();
      }
      const medianMs = [...samples].sort((a, b) => a - b)[1] ?? Infinity;
      measurements.push({ path: pathname, lcpMs: samples, medianMs });
    }
    await info.attach('shop-4g-lcp', {
      body: JSON.stringify(
        {
          viewport: '390×844',
          latencyMs: 150,
          downstreamKbps: 1600,
          upstreamKbps: 750,
          cpuSlowdown: 4,
          coldBrowserCache: true,
          measurements,
        },
        null,
        2,
      ),
      contentType: 'application/json',
    });
    for (const result of measurements) expect(result.medianMs, result.path).toBeLessThan(2500);
  } finally {
    await context.close();
  }
});

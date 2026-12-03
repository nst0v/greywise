import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { env } from '@/lib/env';

import ru from '../../messages/ru/payments.json' with { type: 'json' };
import uk from '../../messages/uk/payments.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

const fixtureSchema = z.object({
  users: z.array(z.object({ id: z.number(), cookie: z.string() })),
  plans: z.array(z.object({ id: z.number(), code: z.string() })),
  course: z.object({ id: z.number(), tariff: z.string(), slug: z.string() }),
});
let fixture: z.infer<typeof fixtureSchema>;
const fixtureFile = path.resolve('.local', `payment-e2e-${randomUUID()}.json`);
function fixtureCommand(action: 'create' | 'delete') {
  execFileSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/payment-fixtures.ts',
      action,
      fixtureFile,
    ],
    { timeout: 60000, stdio: 'pipe', env: { NODE_ENV: 'test' } },
  );
}
test.beforeAll(async () => {
  fixtureCommand('create');
  fixture = fixtureSchema.parse(JSON.parse(await readFile(fixtureFile, 'utf8')));
});
test.afterAll(async () => {
  try {
    if (fixture) fixtureCommand('delete');
  } finally {
    await rm(fixtureFile, { force: true });
  }
});
test.setTimeout(60000);
test.use({ extraHTTPHeaders: { origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin } });

for (const [locale, copy] of [
  ['ru', ru],
  ['uk', uk],
] as const) {
  test(`${locale} pricing has all currencies, yearly prices, FAQ and accessible phone layout`, async ({
    page,
  }) => {
    await page.goto(`/${locale}/vip`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(copy.pricingTitle);
    const currency = page.getByRole('combobox', { name: copy.currency, exact: true });
    await expect(currency).toHaveValue('EUR');
    await expect(currency.locator('option')).toHaveText(['EUR', 'RUB', 'UAH']);
    for (const code of ['EUR', 'RUB', 'UAH']) {
      await currency.selectOption(code);
      expect(
        await page.getByRole('link', { name: copy.choose, exact: true }).count(),
      ).toBeGreaterThanOrEqual(3);
    }
    await page.getByRole('button', { name: copy.year, exact: true }).click();
    await expect(page.getByRole('button', { name: copy.year, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.getByText(copy.faqCancelQuestion, { exact: true }).click();
    await expect(page.getByText(copy.faqCancelAnswer, { exact: true })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await expectAccessible(page);
  });
}

for (const [index, code, currency] of [
  [0, 'fan', 'EUR'],
  [1, 'star', 'RUB'],
  [2, 'legend', 'UAH'],
] as const) {
  test(`FakeProvider buys ${code} in ${currency} in under a minute`, async ({
    page,
    request,
    browser,
  }) => {
    const user = fixture.users[index];
    const plan = fixture.plans.find((candidate) => candidate.code === code);
    if (!user || !plan) throw new Error('Missing payment fixture');
    const token = user.cookie.split(';')[0]?.split('=')[1];
    if (!token) throw new Error('Missing session');
    await page
      .context()
      .addCookies([{ name: 'payload-token', value: token, url: env.NEXT_PUBLIC_SITE_URL }]);
    const started = Date.now();
    await page.goto(`/ru/checkout?kind=subscription&productId=${plan.id}&currency=${currency}`);
    await page.getByRole('button', { name: ru.pay, exact: true }).click();
    await expect(page).toHaveURL(/\/ru\/checkout\/fake\/\d+/u, { timeout: 15000 });
    await page.getByRole('button', { name: ru.simulateSuccess, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(ru.successTitle, {
      timeout: 15000,
    });
    const purchaseMs = Date.now() - started;
    await test.info().attach('purchase-timing', {
      body: JSON.stringify({ code, currency, purchaseMs }),
      contentType: 'application/json',
    });
    expect(purchaseMs).toBeLessThan(60000);
    const guest = await browser.newContext();
    try {
      const guestPage = await guest.newPage();
      await guestPage.goto(page.url());
      await expect(guestPage).toHaveURL(
        new URL('/ru/auth/login', env.NEXT_PUBLIC_SITE_URL).toString(),
      );
    } finally {
      await guest.close();
    }
    await page.getByRole('link', { name: ru.billing, exact: true }).click();
    await expect(page.getByText(ru.status.active, { exact: true })).toBeVisible();
    const receiptLink = page.getByRole('link', { name: ru.receipt, exact: true });
    await expect(receiptLink).toBeVisible();
    const receiptHref = await receiptLink.getAttribute('href');
    if (!receiptHref) throw new Error('Missing receipt URL');
    const receipt = await page.request.get(receiptHref);
    expect(receipt.status()).toBe(200);
    expect(receipt.headers()['content-disposition']).toContain('attachment');
    expect(await receipt.text()).toContain(ru.receiptTest);
    expect((await request.get(receiptHref, { maxRedirects: 0 })).status()).toBe(404);
    await page.getByRole('button', { name: ru.cancel, exact: true }).click();
    await expect(page.getByText(ru.retentionBody, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: ru.confirmCancel, exact: true }).click();
    await expect(page.getByText(ru.status.canceled, { exact: true })).toBeVisible();
  });
}

test('native course checkout exposes failures and pending before a successful enrollment', async ({
  page,
}) => {
  const user = fixture.users[3];
  const token = user?.cookie.split(';')[0]?.split('=')[1];
  if (!token) throw new Error('Missing course buyer');
  await page
    .context()
    .addCookies([{ name: 'payload-token', value: token, url: env.NEXT_PUBLIC_SITE_URL }]);
  const checkout = `/ru/checkout?kind=course&productId=${fixture.course.id}&currency=EUR&tariff=${fixture.course.tariff}`;
  for (const outcome of ['failed', 'pending', 'succeeded'] as const) {
    await page.goto(checkout);
    await page.getByRole('button', { name: ru.pay, exact: true }).click();
    const label =
      outcome === 'failed'
        ? ru.simulateFailure
        : outcome === 'pending'
          ? ru.simulatePending
          : ru.simulateSuccess;
    await page.getByRole('button', { name: label, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      outcome === 'failed'
        ? ru.failedTitle
        : outcome === 'pending'
          ? ru.pendingTitle
          : ru.successTitle,
    );
  }
  await page.goto('/ru/account/courses');
  await expect(page.getByRole('heading', { name: 'Пробный курс', exact: true })).toBeVisible();
  await expectAccessible(page);
});

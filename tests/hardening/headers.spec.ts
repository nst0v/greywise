import { expect, test } from '@playwright/test';

test('production HTML uses fresh nonces, private caching and security headers', async ({
  page,
  request,
}, info) => {
  test.skip(info.project.name !== 'light-390', 'Response policy is viewport independent.');
  const prefetched: string[] = [];
  page.on('request', (outgoing) => {
    if (outgoing.headers()['next-router-prefetch'] === '1') prefetched.push(outgoing.url());
  });
  const first = await request.get('/ru');
  const second = await request.get('/ru');
  const policy = first.headers()['content-security-policy'] ?? '';
  const nonce = /'nonce-([A-Za-z\d+/=]+)'/u.exec(policy)?.[1];
  expect(nonce).toBeTruthy();
  expect(second.headers()['content-security-policy']).not.toContain(`'nonce-${nonce}'`);
  expect(policy).toContain("script-src-attr 'none'");
  expect(policy).toContain("frame-ancestors 'self'");
  expect(policy).not.toContain('unsafe-eval');
  expect(first.headers()['x-content-type-options']).toBe('nosniff');
  expect(first.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(first.headers()['permissions-policy']).toContain('geolocation=()');
  expect(first.headers()['cache-control']).toContain('no-store');
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const failures = JSON.parse(document.documentElement.dataset.testCspFailures ?? '[]') as {
        directive: string;
        blocked: string;
        source: string;
        line: number;
      }[];
      failures.push({
        directive: event.violatedDirective,
        blocked: event.blockedURI,
        source: event.sourceFile,
        line: event.lineNumber,
      });
      document.documentElement.dataset.testCspFailures = JSON.stringify(failures);
    });
  });
  await page.goto('/ru');
  await page.locator('.mobile-tabs button[aria-controls]').click();
  await expect(page.locator('#mobile-menu-sheet')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.evaluate(
    () =>
      new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  );
  expect(prefetched).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.dataset.testCspFailures ?? '[]')).toBe(
    '[]',
  );
  expect(
    await page
      .locator('script[src]')
      .evaluateAll((scripts) =>
        scripts.every(
          (script) =>
            script instanceof HTMLScriptElement &&
            typeof script.nonce === 'string' &&
            script.nonce.length > 0,
        ),
      ),
  ).toBe(true);
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
  expect(
    await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((scripts) =>
        scripts.every((script) => script instanceof HTMLScriptElement && Boolean(script.nonce)),
      ),
  ).toBe(true);
});

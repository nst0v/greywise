import { mkdir, readFile, writeFile } from 'node:fs/promises';

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { publicRoutePaths } from '@/config/routes';

import type { Page } from '@playwright/test';

test.beforeAll(async () => {
  await mkdir('docs/reports', { recursive: true });
});

async function ready(page: Page) {
  await expect(page.locator('main h1').first()).toBeVisible();
  await page.waitForLoadState('load');
  await page.evaluate(() => document.fonts.ready);
}

for (const locale of ['ru', 'uk'] as const) {
  test(`${locale}: every published public page fits four widths`, async ({
    page,
    request,
  }, info) => {
    const sitemap = await request.get(`/sitemap/${locale}.xml`);
    expect(sitemap.ok()).toBe(true);
    const locations = [...(await sitemap.text()).matchAll(/<loc>(.*?)<\/loc>/gu)].map(
      (match) => new URL(match[1] ?? '').pathname,
    );
    const paths = [
      ...new Set([
        ...publicRoutePaths(locale).map((path) => `/${locale}${path === '/' ? '' : path}`),
        ...['login', 'register', 'forgot', 'reset', 'verify'].map(
          (path) => `/${locale}/auth/${path}`,
        ),
        `/${locale}/help`,
        ...locations,
      ]),
    ];
    const evidence: { path: string; width: number; issues: string[] }[] = [];
    const accessibility: { path: string; id: string; nodes: string[] }[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', (error) => consoleErrors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    await page.addInitScript(() =>
      localStorage.setItem(
        'greywiese:presentation',
        JSON.stringify({ welcomed: true, firstPostDismissed: true }),
      ),
    );
    for (const path of paths) {
      const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('load');
      await page.evaluate(() => document.fonts.ready);
      await page
        .locator('main h1')
        .first()
        .waitFor({ state: 'visible', timeout: 5000 })
        .catch(() => undefined);
      const hasHeading = await page.locator('main h1').first().isVisible();
      for (const width of [360, 390, 768, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        const issues = await page.evaluate(() => {
          const failures: string[] = [];
          if (document.documentElement.scrollWidth > innerWidth + 1) failures.push('page overflow');
          for (const el of document.querySelectorAll(
            'main h1,main h2,main h3,main button,main input,main select',
          )) {
            const rect = el.getBoundingClientRect();
            if (!rect.width || !rect.height) continue;
            if (el.closest('[aria-hidden="true"]')) continue;
            const parent = el.closest('[class*="track"],.reels-field');
            if (parent) continue;
            if (rect.left < -1 || rect.right > innerWidth + 1)
              failures.push(`${el.tagName}: ${el.textContent?.slice(0, 60)}`);
          }
          return failures;
        });
        if (response?.status() !== 200) issues.push(`HTTP ${response?.status()}`);
        if (!hasHeading) issues.push('Missing visible H1');
        evidence.push({ path, width, issues });
      }
      await page.setViewportSize(info.project.use.viewport ?? { width: 390, height: 844 });
      const audit = await new AxeBuilder({ page }).analyze();
      accessibility.push(
        ...audit.violations.map((violation) => ({
          path,
          id: violation.id,
          nodes: violation.nodes.map((node) => node.html.replace(/\s(?:src|href)="[^"]*"/gu, '')),
        })),
      );
    }
    await info.attach('page-width-evidence', {
      body: JSON.stringify(evidence, null, 2),
      contentType: 'application/json',
    });
    await writeFile(
      `docs/reports/polish-${info.project.name}-${locale}.json`,
      JSON.stringify(
        {
          measuredAt: new Date().toISOString(),
          pages: paths.length,
          evidence,
          accessibility,
          consoleErrors: [...new Set(consoleErrors)],
        },
        null,
        2,
      ) + '\n',
    );
    expect(evidence.filter((row) => row.issues.length)).toEqual([]);
    expect(accessibility).toEqual([]);
    expect([...new Set(consoleErrors)]).toEqual([]);
  });

  test(`${locale}: eight page types retain reviewed visual baselines`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.addInitScript(() =>
      localStorage.setItem(
        'greywiese:presentation',
        JSON.stringify({ welcomed: true, firstPostDismissed: true }),
      ),
    );
    const cases: [string, string][] = [
      ['home', `/${locale}`],
      ['post', `/${locale}/journal/demo-notebook-1`],
      ['course', `/${locale}/courses/demo-voice-room`],
      ['music', `/${locale}/music`],
      ['pricing', `/${locale}/pricing`],
      ['shop', `/${locale}/shop`],
    ];
    for (const [section, prefix, name] of [
      ['community', '/community/t/', 'thread'],
      ['shop', '/shop/p/', 'product'],
    ]) {
      await page.goto(`/${locale}/${section}`, { waitUntil: 'domcontentloaded' });
      await ready(page);
      const href = await page.locator(`main a[href*="${prefix}"]`).first().getAttribute('href');
      expect(href).toBeTruthy();
      if (href && name) cases.push([name, new URL(href, 'https://portal.invalid').pathname]);
    }
    for (const [name, path] of cases) {
      expect((await page.goto(path, { waitUntil: 'domcontentloaded' }))?.status()).toBe(200);
      await ready(page);
      if (name === 'home') {
        for (const width of [360, 390, 768, 1280]) {
          await page.setViewportSize({ width, height: 844 });
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          ).toBe(true);
        }
        await page.setViewportSize(info.project.use.viewport ?? { width: 390, height: 844 });
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
        const hiddenStarts = await page.locator('.reels-field').evaluateAll(
          (fields) =>
            fields.filter((field) => {
              const first = field.firstElementChild;
              return (
                first && first.getBoundingClientRect().left < field.getBoundingClientRect().left - 1
              );
            }).length,
        );
        expect(hiddenStarts).toBe(0);
      }
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += innerHeight) {
          scrollTo({ top: y, behavior: 'instant' });
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        }
        scrollTo({ top: 0, behavior: 'instant' });
        await Promise.all(
          [...document.images]
            .filter((img) => img.loading !== 'lazy' || img.complete)
            .map((img) => img.decode().catch(() => undefined)),
        );
      });
      await expect(page).toHaveScreenshot(`${name}-${locale}.png`, {
        fullPage: true,
        animations: 'disabled',
        maxDiffPixelRatio: 0.005,
        mask: [page.locator('time'), page.locator('[data-testid="badge-unlock"]')],
      });
    }
    await info.attach('baseline-pages', {
      body: JSON.stringify(cases),
      contentType: 'application/json',
    });
    expect(errors).toEqual([]);
    if (info.project.name === 'light-390') {
      const filename = 'docs/reports/polish-pages.json';
      const previous: unknown = await readFile(filename, 'utf8')
        .then(JSON.parse)
        .catch(() => []);
      const retained = Array.isArray(previous)
        ? previous.filter((row: { locale: string }) => row.locale !== locale)
        : [];
      await writeFile(
        filename,
        JSON.stringify(
          [...retained, ...cases.map(([type, pathname]) => ({ locale, type, pathname }))],
          null,
          2,
        ) + '\n',
      );
    }
  });
}

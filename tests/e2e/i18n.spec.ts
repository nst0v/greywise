import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { publicRoutePaths, resolveRoute, routeAlternates, routes } from '@/config/routes';
import { localeConfig, locales, type Locale } from '@/i18n/config';
import { ownLanguageLabels } from '@/i18n/messages';
import { env } from '@/lib/env';
import { resolveContentRoute } from '@/modules/public-content/paths';

import { adminCredentialsFile, loginAdminRequest } from '../helpers/admin-login';

import type { APIRequestContext, APIResponse, BrowserContext, Page } from '@playwright/test';

const originHeaders = { Origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin };
test.use({ extraHTTPHeaders: originHeaders });

function expectedLocalePath(locale: Locale, pathname: string) {
  return pathname === '/' ? `/${locale}` : `/${locale}${pathname}`;
}

function xmlLocations(xml: string) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/gu)].map((match) =>
    (match[1] ?? '').replaceAll('&amp;', '&'),
  );
}

function messageKeys(value: unknown, prefix = ''): string[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  return Object.entries(value).flatMap(([key, item]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof item === 'string' ? [path] : messageKeys(item, path);
  });
}

async function localeKeys(locale: Locale) {
  const directory = new URL(`../../messages/${locale}/`, import.meta.url);
  const files = (await readdir(directory)).filter((file) => file.endsWith('.json'));
  const keys = await Promise.all(
    files.map(async (file) => {
      const messages: unknown = JSON.parse(await readFile(new URL(file, directory), 'utf8'));
      return messageKeys(messages, file === 'common.json' ? '' : file.replace(/\.json$/u, ''));
    }),
  );
  return keys.flat();
}

async function retryLimitedWrite(action: () => Promise<APIResponse>) {
  const response = await action();
  if (response.status() !== 429) return response;
  const retryAfter = Number(response.headers()['retry-after']);
  const seconds = Number.isFinite(retryAfter) ? Math.min(60, Math.max(1, retryAfter)) : 1;
  await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
  return action();
}

async function cleanupWrites(actions: (() => Promise<APIResponse>)[], completed: boolean) {
  const results = await Promise.allSettled(actions.map((action) => retryLimitedWrite(action)));
  const failures = results.flatMap((result) =>
    result.status === 'rejected'
      ? ['Cleanup request did not complete']
      : result.value.ok()
        ? []
        : [`Cleanup returned ${result.value.status()}`],
  );
  if (completed) expect(failures).toEqual([]);
  else
    for (const description of failures)
      test.info().annotations.push({ type: 'cleanup', description });
}

async function login(request: APIRequestContext) {
  const credentials = z
    .object({ email: z.email(), password: z.string().min(1) })
    .parse(JSON.parse(await readFile(adminCredentialsFile, 'utf8')));
  return loginAdminRequest(request, credentials);
}

function lexicalBody(text: string) {
  return {
    root: {
      type: 'root',
      version: 1,
      direction: null,
      format: '',
      indent: 0,
      children: [
        {
          type: 'paragraph',
          version: 1,
          direction: null,
          format: '',
          indent: 0,
          children: [
            { type: 'text', version: 1, text, detail: 0, format: 0, mode: 'normal', style: '' },
          ],
        },
      ],
    },
  };
}

async function switchTo(page: Page, locale: Locale) {
  // Footer links stay available at both desktop and mobile widths.
  const switcher = page
    .getByRole('contentinfo')
    .getByRole('link', { name: ownLanguageLabels[locale].label, exact: true });
  await switcher.click({ timeout: 10_000 });
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
  await expect(page).toHaveURL(new RegExp(`/${locale}(?:/|\\?|#|$)`, 'u'));
}

async function assertLocaleMetadata(page: Page, locale: Locale, url: string) {
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', url);
  const contentPath = new URL(url).pathname.replace(new RegExp(`^/${locale}(?=/|$)`, 'u'), '');
  const content = resolveContentRoute(contentPath.split('/').filter(Boolean));
  for (const alternate of locales) {
    const link = page.locator(
      `link[rel="alternate"][hreflang="${localeConfig[alternate].hreflang}"]`,
    );
    const pathname =
      new URL(url).pathname.replace(new RegExp(`^/${locale}(?=/|$)`, 'u'), '') || '/';
    const route = resolveRoute(pathname, locale);
    const alternatePath = route ? routeAlternates(route)[alternate] : undefined;
    if (content?.slug && alternate !== locale && !(await link.count())) continue;
    if (alternatePath) {
      await expect(link).toHaveAttribute(
        'href',
        new URL(expectedLocalePath(alternate, alternatePath), url).toString(),
      );
    } else {
      await expect(link).toHaveAttribute('href', new RegExp(`/${alternate}(?:/|$)`, 'u'));
    }
    const destination = await link.getAttribute('href');
    expect(destination).toBeTruthy();
    expect(
      (await page.context().request.get(destination ?? '', { maxRedirects: 0 })).status(),
    ).toBe(200);
  }
  const russianAlternate = page.locator('link[rel="alternate"][hreflang="ru"]');
  const defaultHref = await (
    (await russianAlternate.count())
      ? russianAlternate
      : page.locator(`link[rel="alternate"][hreflang="${locale}"]`)
  ).getAttribute('href');
  await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute(
    'href',
    defaultHref ?? '',
  );
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute(
    'content',
    localeConfig[locale].og,
  );
  for (const alternate of locales.filter((language) => language !== locale)) {
    await expect(
      page.locator(`meta[property="og:locale:alternate"][content="${localeConfig[alternate].og}"]`),
    ).toHaveAttribute('content', localeConfig[alternate].og);
  }
  const structuredData = await page.locator('script[type="application/ld+json"]').allTextContents();
  const originalLanguage = page.locator('[data-original-language]');
  const inLanguage = (await originalLanguage.count())
    ? await originalLanguage.getAttribute('data-original-language')
    : locale;
  expect(
    structuredData.some((text) => {
      const data: unknown = JSON.parse(text);
      return Boolean(
        data && typeof data === 'object' && 'inLanguage' in data && data.inLanguage === inLanguage,
      );
    }),
  ).toBe(true);
}

test('root negotiates in one redirect and unsupported locale prefixes stay 404', async ({
  request,
}) => {
  for (const { headers, locale } of [
    { headers: { cookie: 'NEXT_LOCALE=uk', 'accept-language': 'ru' }, locale: 'uk' },
    {
      headers: { cookie: 'NEXT_LOCALE=invalid', 'accept-language': 'ru;q=1,uk-UA;q=0.1' },
      locale: 'uk',
    },
    { headers: { cookie: '', 'accept-language': 'fr,en;q=0.8' }, locale: 'ru' },
  ]) {
    const response = await request.get('/', { headers, maxRedirects: 0 });
    expect(response.status()).toBe(302);
    const location = response.headers().location;
    expect(location).toBeTruthy();
    if (!location) throw new Error('Missing locale redirect');
    expect(new URL(location).pathname).toBe(`/${locale}`);
    expect((await request.get(location, { maxRedirects: 0 })).status()).toBe(200);
  }
  for (const pathname of ['/en', '/de/about']) {
    expect((await request.get(pathname, { maxRedirects: 0 })).status()).toBe(404);
  }
});

test('every sitemap URL has localized content, complete SEO and no raw message keys', async ({
  page,
  request,
}) => {
  test.setTimeout(240_000);
  const indexResponse = await request.get('/sitemap.xml');
  expect(indexResponse.status()).toBe(200);
  const index = await indexResponse.text();
  expect(index).toContain('<sitemapindex');
  const sitemaps = xmlLocations(index);
  expect(sitemaps).toHaveLength(locales.length);

  const keys = Object.fromEntries(
    await Promise.all(locales.map(async (locale) => [locale, await localeKeys(locale)])),
  ) as Record<Locale, string[]>;
  for (const locale of locales) {
    const sitemapUrl = sitemaps.find((url) => url.endsWith(`/sitemap/${locale}.xml`));
    expect(sitemapUrl).toBeTruthy();
    if (!sitemapUrl) throw new Error(`Missing sitemap for ${locale}`);
    const sitemapResponse = await request.get(sitemapUrl);
    expect(sitemapResponse.status()).toBe(200);
    const urls = xmlLocations(await sitemapResponse.text());
    for (const pathname of publicRoutePaths(locale)) {
      expect(
        urls.some((url) => new URL(url).pathname === expectedLocalePath(locale, pathname)),
      ).toBe(true);
    }
    for (const url of urls) {
      const response = await page.goto(url);
      expect(response?.status()).toBe(200);
      await assertLocaleMetadata(page, locale, url);
      const pathname =
        new URL(url).pathname.replace(new RegExp(`^/${locale}(?=/|$)`, 'u'), '') || '/';
      const route = resolveRoute(pathname, locale);
      if (
        route &&
        routes[route].kind === 'list' &&
        !resolveContentRoute(pathname.split('/').filter(Boolean))
      ) {
        await expect(page.locator('[data-what-next]')).toBeVisible();
      }
      const text = await page.locator('body').innerText();
      for (const key of keys[locale]) expect(text).not.toContain(key);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
    }
  }
});

test('switches three equivalent pages while preserving query, fragment and scroll', async ({
  page,
}) => {
  for (const pathname of ['/', '/about', '/legal/privacy']) {
    await page.goto(
      `${expectedLocalePath('ru', pathname)}?from=instagram&tag=music&tag=live#main-content`,
    );
    const link = page
      .getByRole('contentinfo')
      .getByRole('link', { name: ownLanguageLabels.uk.label, exact: true });
    // Scrolling into view can move the page again as the rest of the feed streams in.
    // Record the position at the actual click, before the router handles the link.
    await link.evaluate((element) => {
      element.addEventListener(
        'click',
        () => {
          sessionStorage.setItem(
            'test:click',
            JSON.stringify({ x: window.scrollX, y: window.scrollY }),
          );
        },
        { capture: true, once: true },
      );
    });
    await switchTo(page, 'uk');
    const scroll = z
      .object({ x: z.number(), y: z.number() })
      .parse(
        await page.evaluate(
          () => JSON.parse(sessionStorage.getItem('test:click') ?? 'null') as unknown,
        ),
      );
    await expect(page).toHaveURL(
      `${expectedLocalePath('uk', pathname)}?from=instagram&tag=music&tag=live#main-content`,
    );
    await expect
      .poll(() =>
        page.evaluate((y) => {
          const maximum = document.documentElement.scrollHeight - window.innerHeight;
          return window.scrollY - Math.min(y, maximum);
        }, scroll.y),
      )
      .toBeCloseTo(0, 0);
    expect(await page.evaluate(() => window.scrollX)).toBe(scroll.x);
    await expect
      .poll(async () =>
        (await page.context().cookies()).find((item) => item.name === 'NEXT_LOCALE'),
      )
      .toMatchObject({ value: 'uk', httpOnly: true, sameSite: 'Lax' });
    await expect(page.getByRole('contentinfo').getByRole('status')).not.toBeEmpty();
    await switchTo(page, 'ru');
  }
});

test('the mobile menu exposes keyboard-operable language segments in its top row', async ({
  page,
}, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('mobile'), 'The desktop header has its own pill.');
  await page.goto('/ru/about?source=menu#main-content');
  const menu = page.getByRole('button', { name: /открыть меню|відкрити меню/iu });
  await menu.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const ukrainian = dialog.getByRole('link', { name: ownLanguageLabels.uk.label, exact: true });
  await expect(ukrainian).toHaveAttribute('lang', 'uk');
  await expect(ukrainian).toHaveAttribute('hreflang', 'uk');
  await ukrainian.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/uk/about?source=menu#main-content');
  await expect(page.getByRole('dialog')).not.toBeVisible();
});

test('translated editorial slugs switch to the same document and reject unauthorized writes', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const request = page.context().request;
  const anonymous = await browser.newContext({ baseURL, extraHTTPHeaders: originHeaders });
  try {
    const denied = await retryLimitedWrite(() =>
      anonymous.request.post('/api/pages', { data: { title: 'Unauthorized fixture' } }),
    );
    expect([401, 403]).toContain(denied.status());
  } finally {
    await anonymous.close();
  }
  const suffix = randomUUID();
  const slugs = { ru: `istoriya-${suffix}`, uk: `istoriia-${suffix}` };
  const user = await login(request);
  const created = await retryLimitedWrite(() =>
    request.post('/api/pages?locale=ru', {
      data: {
        title: 'История одной песни',
        slug: slugs.ru,
        body: lexicalBody('Музыка помогает оставаться рядом.'),
        status: 'published',
        singleLanguage: true,
      },
    }),
  );
  expect(created.ok()).toBe(true);
  const { doc } = z.object({ doc: z.object({ id: z.number() }) }).parse(await created.json());
  let completed = false;
  try {
    const fallbackPath = `/uk/pages/${slugs.ru}`;
    const fallbackResponse = await page.goto(fallbackPath);
    expect(fallbackResponse?.status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
    await expect(page.locator('article')).toHaveAttribute('lang', 'ru');
    await expect(page.locator('[data-original-language="ru"]')).toBeVisible();
    const fallbackCanonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(fallbackCanonical && new URL(fallbackCanonical).pathname).toBe(fallbackPath);
    const fallbackJson = z
      .object({ inLanguage: z.literal('ru'), url: z.string() })
      .parse(JSON.parse(await page.locator('script[type="application/ld+json"]').innerText()));
    expect(new URL(fallbackJson.url).pathname).toBe(fallbackPath);
    const translated = await retryLimitedWrite(() =>
      request.patch(`/api/pages/${doc.id}?locale=uk`, {
        data: {
          title: 'Історія однієї пісні',
          slug: slugs.uk,
          body: lexicalBody('Музика допомагає залишатися поруч.'),
        },
      }),
    );
    expect(translated.ok()).toBe(true);
    await page.goto(fallbackPath);
    const aliasCanonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(aliasCanonical && new URL(aliasCanonical).pathname).toBe(`/uk/pages/${slugs.uk}`);
    await expect(page.locator('[data-original-language]')).toHaveCount(0);
    await page.goto(`/ru/pages/${slugs.ru}?from=instagram#main-content`);
    await expect(
      page.getByRole('heading', { name: 'История одной песни', exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByRole('contentinfo')
        .getByRole('link', { name: ownLanguageLabels.uk.label, exact: true }),
    ).toHaveAttribute('href', `/uk/pages/${slugs.uk}?from=instagram#main-content`);
    await switchTo(page, 'uk');
    await expect(page).toHaveURL(`/uk/pages/${slugs.uk}?from=instagram#main-content`);
    await expect(
      page.getByRole('heading', { name: 'Історія однієї пісні', exact: true }),
    ).toBeVisible();
    await expect(page.locator('link[rel="alternate"][hreflang="ru"]')).toHaveAttribute(
      'href',
      new RegExp(`/ru/pages/${slugs.ru}$`, 'u'),
    );
    const source = await (await request.get(`/uk/pages/${slugs.uk}`)).text();
    expect(source).toContain(`/ru/pages/${slugs.ru}`);
    expect(source).toContain(`/uk/pages/${slugs.uk}`);
    completed = true;
  } finally {
    await cleanupWrites(
      [
        () => request.delete(`/api/pages/${doc.id}`),
        () => request.patch(`/api/users/${user.id}`, { data: { locale: user.locale ?? 'ru' } }),
      ],
      completed,
    );
  }
});

test('stored account language survives a second device without a locale cookie and selects admin language', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const request = page.context().request;
  const user = await login(request);
  let secondDevice: BrowserContext | undefined;
  let completed = false;
  try {
    await page.goto('/ru/about');
    await switchTo(page, 'uk');
    const meResponse = await request.get('/api/users/me');
    expect(
      z.object({ user: z.object({ locale: z.string() }) }).parse(await meResponse.json()).user
        .locale,
    ).toBe('uk');
    secondDevice = await browser.newContext({ baseURL, extraHTTPHeaders: originHeaders });
    await login(secondDevice.request);
    expect((await secondDevice.cookies()).some((cookie) => cookie.name === 'NEXT_LOCALE')).toBe(
      false,
    );
    const otherPage = await secondDevice.newPage();
    await otherPage.goto('/');
    await expect(otherPage).toHaveURL('/uk');
    await expect(otherPage.locator('html')).toHaveAttribute('lang', 'uk');
    await secondDevice.addCookies([
      { name: 'NEXT_LOCALE', value: 'ru', url: env.NEXT_PUBLIC_SITE_URL },
    ]);
    await otherPage.goto('/');
    await expect(otherPage).toHaveURL('/uk');
    await page.goto('/admin');
    await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
    const adminCookie = (await page.context().cookies()).find(
      (cookie) => cookie.name === 'payload-lng',
    );
    expect(adminCookie?.value).toBe('uk');
    const closedNavToggle = page
      .locator('button.nav-toggler:not(.nav-toggler--is-open):visible')
      .first();
    if (await closedNavToggle.count()) await closedNavToggle.click({ timeout: 10_000 });
    const russianAdminButton = page
      .locator('.greywiese-admin-languages')
      .getByRole('button', { name: localeConfig.ru.name, exact: true });
    await russianAdminButton.click({ timeout: 10_000 });
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect
      .poll(async () => {
        const response = await request.get('/api/users/me');
        return z.object({ user: z.object({ locale: z.string() }) }).parse(await response.json())
          .user.locale;
      })
      .toBe('ru');
    completed = true;
  } finally {
    await secondDevice?.close();
    await cleanupWrites(
      [() => request.patch(`/api/users/${user.id}`, { data: { locale: user.locale ?? 'ru' } })],
      completed,
    );
  }
});

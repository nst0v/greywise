import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { localeConfig, locales, type Locale } from '@/i18n/config';
import { ownLanguageLabels } from '@/i18n/messages';
import { getPathname } from '@/i18n/navigation';
import { publicRoutes } from '@/modules/seo/routes';

import type { APIRequestContext, BrowserContext, Page } from '@playwright/test';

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

async function login(request: APIRequestContext) {
  const credentials = z
    .object({ email: z.email(), password: z.string().min(1) })
    .parse(
      JSON.parse(
        await readFile(new URL('../../.local/admin-credentials.json', import.meta.url), 'utf8'),
      ),
    );
  const response = await request.post('/api/users/login', { data: credentials });
  expect(response.ok()).toBe(true);
  const result = z
    .object({ user: z.object({ id: z.number(), locale: z.enum(locales).nullish() }) })
    .parse(await response.json());
  return result.user;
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
  await switcher.click();
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
  await expect(page).toHaveURL(new RegExp(`/${locale}(?:/|\\?|#|$)`, 'u'));
}

async function assertLocaleMetadata(page: Page, locale: Locale, url: string) {
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', url);
  for (const alternate of locales) {
    const link = page.locator(
      `link[rel="alternate"][hreflang="${localeConfig[alternate].hreflang}"]`,
    );
    await expect(link).toHaveAttribute('href', new RegExp(`/${alternate}(?:/|$)`, 'u'));
  }
  await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute(
    'href',
    /\/ru(?:\/|$)/u,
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
  expect(
    structuredData.some((text) => {
      const data: unknown = JSON.parse(text);
      return Boolean(
        data && typeof data === 'object' && 'inLanguage' in data && data.inLanguage === locale,
      );
    }),
  ).toBe(true);
}

test('every sitemap URL has localized content, complete SEO and no raw message keys', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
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
    for (const pathname of publicRoutes) {
      expect(
        urls.some((url) => new URL(url).pathname === getPathname({ locale, href: pathname })),
      ).toBe(true);
    }
    for (const url of urls) {
      const response = await page.goto(url);
      expect(response?.status()).toBe(200);
      await assertLocaleMetadata(page, locale, url);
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
  for (const pathname of ['/', '/about', '/privacy']) {
    await page.goto(
      `${getPathname({ locale: 'ru', href: pathname })}?from=instagram&tag=music&tag=live#main-content`,
    );
    const link = page
      .getByRole('contentinfo')
      .getByRole('link', { name: ownLanguageLabels.uk.label, exact: true });
    await link.scrollIntoViewIfNeeded();
    const scroll = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
    await switchTo(page, 'uk');
    await expect(page).toHaveURL(
      `${getPathname({ locale: 'uk', href: pathname })}?from=instagram&tag=music&tag=live#main-content`,
    );
    const targetMaximum = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    );
    await expect
      .poll(async () => page.evaluate(() => window.scrollY))
      .toBeCloseTo(Math.min(scroll.y, targetMaximum), 0);
    expect(await page.evaluate(() => window.scrollX)).toBe(scroll.x);
    const cookie = (await page.context().cookies()).find((item) => item.name === 'NEXT_LOCALE');
    expect(cookie).toMatchObject({ value: 'uk', httpOnly: true, sameSite: 'Lax' });
    await expect(page.getByRole('contentinfo').getByRole('status')).not.toBeEmpty();
    await switchTo(page, 'ru');
  }
});

test('the mobile menu exposes keyboard-operable language segments in its top row', async ({
  page,
}, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('mobile'), 'The desktop header has its own pill.');
  await page.goto('/ru/about?source=menu#main-content');
  const menu = page.getByRole('banner').getByRole('button');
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
  request,
  browser,
  baseURL,
}) => {
  const anonymous = await browser.newContext({ baseURL });
  try {
    const denied = await anonymous.request.post('/api/pages', {
      data: { title: 'Unauthorized fixture' },
    });
    expect([401, 403]).toContain(denied.status());
  } finally {
    await anonymous.close();
  }
  const suffix = randomUUID();
  const slugs = { ru: `istoriya-${suffix}`, uk: `istoriia-${suffix}` };
  const user = await login(request);
  const created = await request.post('/api/pages?locale=ru', {
    data: {
      title: 'История одной песни',
      slug: slugs.ru,
      body: lexicalBody('Музыка помогает оставаться рядом.'),
      status: 'published',
    },
  });
  expect(created.ok()).toBe(true);
  const { doc } = z.object({ doc: z.object({ id: z.number() }) }).parse(await created.json());
  try {
    const translated = await request.patch(`/api/pages/${doc.id}?locale=uk`, {
      data: {
        title: 'Історія однієї пісні',
        slug: slugs.uk,
        body: lexicalBody('Музика допомагає залишатися поруч.'),
      },
    });
    expect(translated.ok()).toBe(true);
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
  } finally {
    await request.delete(`/api/pages/${doc.id}`);
    await request.patch(`/api/users/${user.id}`, { data: { locale: user.locale ?? 'ru' } });
  }
});

test('stored account language survives a second device without a locale cookie and selects admin language', async ({
  page,
  request,
  browser,
  baseURL,
}) => {
  const user = await login(request);
  let secondDevice: BrowserContext | undefined;
  try {
    await page.goto('/ru/about');
    await switchTo(page, 'uk');
    const meResponse = await request.get('/api/users/me');
    expect(
      z.object({ user: z.object({ locale: z.string() }) }).parse(await meResponse.json()).user
        .locale,
    ).toBe('uk');
    secondDevice = await browser.newContext({ baseURL });
    await login(secondDevice.request);
    // A fresh context has authentication only; root negotiation must read the database preference.
    expect((await secondDevice.cookies()).some((cookie) => cookie.name === 'NEXT_LOCALE')).toBe(
      false,
    );
    const otherPage = await secondDevice.newPage();
    await otherPage.goto('/');
    await expect(otherPage).toHaveURL('/uk');
    await expect(otherPage.locator('html')).toHaveAttribute('lang', 'uk');
    await page.goto('/admin');
    await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
    const adminCookie = (await page.context().cookies()).find(
      (cookie) => cookie.name === 'payload-lng',
    );
    expect(adminCookie?.value).toBe('uk');
  } finally {
    await secondDevice?.close();
    await request.patch(`/api/users/${user.id}`, { data: { locale: user.locale ?? 'ru' } });
  }
});

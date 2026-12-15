import { expect, test } from '@playwright/test';

import ruChat from '../../messages/ru/chat.json' with { type: 'json' };
import ru from '../../messages/ru/common.json' with { type: 'json' };
import ukChat from '../../messages/uk/chat.json' with { type: 'json' };
import uk from '../../messages/uk/common.json' with { type: 'json' };

import type { Page } from '@playwright/test';

// Route interception must own the delayed requests in these scenarios.
test.use({ serviceWorkers: 'block' });

async function holdNavigation(page: Page, path: string) {
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    (url) => url.pathname === path,
    async (route) => {
      if (route.request().headers().rsc === '1') await gate;
      await route.continue();
    },
  );
  return () => release?.();
}

test('a slow section change shows one matching skeleton, then gives way to the latest destination', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
  await page.goto('/ru');
  await expect(page.getByRole('button', { name: ru.site.switchToLight })).toBeVisible();
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
  const origin = await page.evaluate(() => performance.timeOrigin);
  const nav = page.locator(isMobile ? '.mobile-tabs' : '.desktop-navigation');
  const release = await holdNavigation(page, '/ru/community');
  try {
    await page.evaluate(() => {
      document.addEventListener('click', () => performance.mark('nav-start'), {
        once: true,
        capture: true,
      });
      const observer = new MutationObserver(() => {
        if (!document.querySelector('.route-pending')) return;
        performance.mark('nav-preview');
        observer.disconnect();
      });
      observer.observe(document.body, { childList: true, subtree: true });
    });
    await nav.locator('a[href="/ru/community"]').click();
    const preview = page.locator('.route-pending [data-skeleton="forum"]');
    await expect(preview).toBeVisible();
    await expect(preview).toHaveAttribute('aria-hidden', 'true');
    await expect(preview).not.toHaveCSS('animation-name', 'none');
    await expect(
      page.locator('.site-shell [role="status"]').filter({ hasText: ru.loading.label }),
    ).toHaveText(ru.loading.label);
    expect(
      await page.evaluate(
        () => performance.measure('nav-delay', 'nav-start', 'nav-preview').duration,
      ),
    ).toBeGreaterThanOrEqual(150);
    await expect(page.getByRole('main')).toBeHidden();
    await expect(nav).toBeVisible();
    await nav.locator('a[href="/ru/questions"]').click();
    await expect(page).toHaveURL('/ru/questions');
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
  } finally {
    release();
  }
  await expect(page.locator('.route-pending, .route-loading')).toHaveCount(0);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
});

test('reduced motion keeps the loading layout static and the translated status available', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.goto('/uk/journal');
  await expect(page.getByRole('button', { name: uk.site.switchToLight })).toBeVisible();
  // Direct HTML can still be streaming after the header has hydrated.
  await expect(page.getByRole('main').getByRole('searchbox')).toBeVisible();
  await expect(page.locator('.route-loading')).toHaveCount(0);
  if (isMobile) await page.locator('.mobile-tabs button').tap();
  const nav = page.locator(isMobile ? '.mobile-menu__links' : '.desktop-navigation');
  const origin = await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      if (document.querySelector('.route-loading')) performance.mark('second-placeholder');
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return performance.timeOrigin;
  });
  const release = await holdNavigation(page, '/uk/shop');
  try {
    await nav.locator('a[href="/uk/shop"]').click();
    const preview = page.locator('.route-pending [data-skeleton="shop"]');
    await expect(preview).toBeVisible();
    await expect(preview).toHaveCSS('animation-name', 'none');
    await expect(
      page.locator('.site-shell [role="status"]').filter({ hasText: uk.loading.label }),
    ).toHaveText(uk.loading.label);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  } finally {
    release();
  }
  await expect(page).toHaveURL('/uk/shop');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('.route-pending, .route-loading')).toHaveCount(0);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
  expect(await page.evaluate(() => performance.getEntriesByName('second-placeholder').length)).toBe(
    0,
  );
});

test('a query change keeps the archive available, anchors and history do not flash a skeleton', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/ru/journal');
  await expect(page.getByRole('button', { name: ru.site.switchToLight })).toBeVisible();
  const main = page.getByRole('main');
  const link = main.locator('a[href$="?format=photo"]');
  const release = await holdNavigation(page, '/ru/journal');
  try {
    await link.click();
    await expect(page.locator('.route-update')).toBeVisible();
    await expect(main.getByRole('searchbox')).toBeVisible();
    await expect(page.locator('.route-pending')).toHaveCount(0);
  } finally {
    release();
  }
  await expect(link).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.route-update')).toHaveCount(0);
  await page.locator('.skip-link').press('Enter');
  await expect(page).toHaveURL('/ru/journal?format=photo#main-content');
  await page.goBack();
  await expect(page).toHaveURL('/ru/journal?format=photo');
  await expect(page.locator('.route-update, .route-pending')).toHaveCount(0);
});

test('home starts with only the chat launcher below 48rem unless explicitly opened', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const dock = page.locator('#chat');
  const requests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname === '/api/chat/events' || (url.pathname === '/api/chat' && !url.search))
      requests.push(url.pathname);
  });
  await page.setViewportSize({ width: isMobile ? 390 : 767, height: 844 });
  for (const [locale, copy] of Object.entries({ ru: ruChat, uk: ukChat })) {
    await page.goto('/' + locale);
    const launcher = dock.getByRole('button', { name: copy.open });
    await expect(launcher).toBeInViewport({ ratio: 1 });
    await expect(launcher).toHaveCSS('width', '44px');
    await expect(launcher).toHaveCSS('height', '44px');
    await expect(dock).toHaveAttribute('data-chat', 'closed');
    await expect(page.getByRole('dialog', { name: copy.title })).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('greywiese:chat-mode'))).toBeNull();
  }
  expect(requests).toEqual([]);
  await page.goto('/ru#chat');
  await expect(page.getByRole('dialog', { name: ruChat.title })).toBeVisible();
  await page.setViewportSize({ width: 768, height: 844 });
  await page.goto('/uk');
  await expect(dock.getByRole('button', { name: ukChat.close })).toBeVisible();
  await expect(dock).toHaveAttribute('data-chat', 'window');
});

test('chat shrinks once on sign-in and stays a button across sections and history', async ({
  page,
  isMobile,
}) => {
  if (isMobile)
    await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'window'));
  await page.goto('/ru');
  const dock = page.locator('#chat');
  await expect(dock.getByRole('button', { name: ruChat.close })).toBeVisible();
  await expect(page.locator('main h1')).toBeVisible();
  const login = page.locator('.header-login');
  await expect(login).toHaveAttribute('href', '/ru/auth/login');

  // Checking only the destination misses a single painted frame of the room.
  const recording = await page.evaluateHandle(() => {
    const sizes: string[] = [];
    let frame = 0;
    function sample() {
      const box = document.getElementById('chat')?.getBoundingClientRect();
      const size = box ? `${box.width}x${box.height}` : 'missing';
      if (sizes.at(-1) !== size) sizes.push(size);
      frame = requestAnimationFrame(sample);
    }
    sample();
    return () => {
      cancelAnimationFrame(frame);
      return sizes;
    };
  });
  const release = await holdNavigation(page, '/ru/auth/login');
  try {
    await login.click();
    await expect(page.locator('.route-pending [data-skeleton="form"]')).toBeVisible();
  } finally {
    release();
  }
  await expect(page.locator('main[data-auth="login"]')).toBeVisible();
  await expect(dock).toHaveAttribute('data-chat', 'closed');
  await page.locator('.wordmark').click();
  await expect(page).toHaveURL('/ru');
  await expect(page.locator('main h1')).toBeVisible();
  await expect(dock.getByRole('button', { name: ruChat.open })).toBeVisible();
  const nav = page.locator(isMobile ? '.mobile-tabs' : '.desktop-navigation');
  for (const section of ['questions', 'community']) {
    await nav.locator(`a[href="/ru/${section}"]`).click();
    await expect(page).toHaveURL('/ru/' + section);
    await expect(dock).toHaveAttribute('data-chat', 'closed');
  }
  await page.goBack();
  await expect(page).toHaveURL('/ru/questions');
  await page.goBack();
  await expect(page).toHaveURL('/ru');
  await expect(page.locator('main h1')).toBeVisible();
  await expect(dock).toHaveCSS('width', '44px');
  expect(await recording.evaluate((stop) => stop())).toEqual([expect.any(String), '44x44']);
  expect(await page.evaluate(() => localStorage.getItem('greywiese:chat-mode'))).toBe(
    isMobile ? 'window' : null,
  );
});

test('chat opens on request in a section and keeps the home preference separate', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'window'));
  await page.goto('/uk/journal');
  const dock = page.locator('#chat');
  const launcher = dock.getByRole('button', { name: ukChat.expand });
  await expect(launcher).toHaveCSS('width', '44px');
  await launcher.click();
  await expect(page.getByRole('button', { name: ukChat.restore })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(launcher).toBeFocused();
  await page.locator(isMobile ? '.mobile-tabs a[href="/uk"]' : '.wordmark').click();
  await expect(page).toHaveURL('/uk');
  await expect(page.locator('main h1')).toBeVisible();
  await expect(dock).toHaveAttribute('data-chat', 'closed');
  expect(await page.evaluate(() => localStorage.getItem('greywiese:chat-mode'))).toBe('window');
  await dock.getByRole('button', { name: ukChat.open }).click();
  await expect(dock.getByRole('button', { name: ukChat.close })).toBeVisible();
});

test('navigation feedback preserves missing-page responses and guest sign-in', async ({ page }) => {
  const missing = await page.request.get('/ru/journal/absent-navigation-test-404', {
    headers: { Accept: 'text/html' },
  });
  expect(missing.status()).toBe(404);
  await page.goto('/ru');
  await page.locator('.header-login').click();
  await expect(page).toHaveURL('/ru/auth/login');
  await expect(page.locator('main input[name="email"]')).toBeVisible();
  await expect(page.locator('.route-pending, .route-loading')).toHaveCount(0);
});

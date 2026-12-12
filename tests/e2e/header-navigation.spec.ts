import { expect, test } from '@playwright/test';

for (const locale of ['ru', 'uk']) {
  test(
    'active navigation follows clicks and browser history without a reload / ' + locale,
    async ({ page }, info) => {
      const mobile = info.project.name.startsWith('mobile');
      const base = '/' + locale;
      const nav = page.locator(mobile ? '.mobile-tabs' : '.desktop-navigation');
      const brand = page.locator('.site-header .wordmark');
      const destination = mobile ? '/fans' : '/questions';
      await page.goto(base + '?from=instagram');
      const started = await page.evaluate(() => performance.timeOrigin);
      const check = async (path: string) => {
        const current = nav.locator(':scope > a[aria-current="page"]');
        await expect(current).toHaveCount(1);
        await expect(current).toHaveAttribute('href', base + path);
        await expect(current).toHaveCSS('text-decoration-line', 'underline');
        await expect(current).toHaveCSS('font-weight', '600');
        if (path === '') await expect(brand).toHaveAttribute('aria-current', 'page');
        else await expect(brand).not.toHaveAttribute('aria-current');
        expect(await page.evaluate(() => performance.timeOrigin)).toBe(started);
      };
      await check('');
      for (const path of ['/watch', destination]) {
        await nav.locator(`:scope > a[href="${base}${path}"]`).click();
        await expect(page).toHaveURL(base + path);
        if (!mobile) await page.mouse.move(10, 350);
        await check(path);
      }
      await page.goBack();
      await expect(page).toHaveURL(base + '/watch');
      await check('/watch');
      await page.goForward();
      await expect(page).toHaveURL(base + destination);
      await check(destination);
      await brand.click();
      await expect(page).toHaveURL(base);
      await check('');
    },
  );
}

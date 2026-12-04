import { mkdir } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import { render } from '@react-email/components';
import { createElement } from 'react';

import { notificationCopy } from '@/modules/notifications/copy';
import { NotificationEmail } from '@/modules/notifications/notification-email';

const luminance = (rgb: number[]) =>
  rgb.reduce((sum, channel, index) => {
    const normalized = channel / 255;
    const linear =
      normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
    return sum + linear * ([0.2126, 0.7152, 0.0722][index] ?? 0);
  }, 0);
function contrast(foreground: string, background: string) {
  const color = (value: string) => luminance((value.match(/\d+/gu) ?? []).slice(0, 3).map(Number));
  const light = color(foreground);
  const dark = color(background);
  return (Math.max(light, dark) + 0.05) / (Math.min(light, dark) + 0.05);
}

test.use({ viewport: { width: 390, height: 844 } });

for (const locale of ['ru', 'uk'] as const)
  for (const scheme of ['light', 'dark'] as const) {
    test(`${locale} notification email renders readable controls in ${scheme} at390px`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      const copy = notificationCopy[locale];
      const href = `http://localhost:3000/${locale}/account/notifications`;
      const unsubscribe = `http://localhost:3000/api/notifications/unsubscribe?token=test-${locale}`;
      const html = await render(
        createElement(NotificationEmail, {
          locale,
          subject: copy.types.digest.title,
          body: copy.types.digest.body,
          action: copy.action,
          href,
          unsubscribe: { href: unsubscribe, label: copy.unsubscribe },
        }),
      );
      await page.setContent(html);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.getByRole('heading', { name: copy.types.digest.title })).toBeVisible();
      const action = page.getByRole('link', { name: copy.action, exact: true });
      const unsubscribeLink = page.getByRole('link', { name: copy.unsubscribe, exact: true });
      await expect(action).toHaveAttribute('href', href);
      await expect(unsubscribeLink).toHaveAttribute('href', unsubscribe);
      const body = await page.locator('body').evaluate((node) => ({
        width: node.scrollWidth,
        viewport: document.documentElement.clientWidth,
        background: getComputedStyle(node).backgroundColor,
      }));
      expect(body.width).toBeLessThanOrEqual(body.viewport);
      expect(body.background).toBe(scheme === 'light' ? 'rgb(233, 228, 220)' : 'rgb(31, 29, 24)');
      const content = await page.locator('.mail-content').evaluate((node) => ({
        background: getComputedStyle(node).backgroundColor,
        color: getComputedStyle(node).color,
      }));
      expect(content.background).toBe(
        scheme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(31, 29, 24)',
      );
      expect(contrast(content.color, content.background)).toBeGreaterThanOrEqual(4.5);
      for (const control of [action, unsubscribeLink]) {
        await expect(control).toBeVisible();
        const styles = await control.evaluate((node) => {
          const style = getComputedStyle(node);
          return {
            color: style.color,
            background: style.backgroundColor,
            fontSize: style.fontSize,
            width: node.getBoundingClientRect().width,
            height: node.getBoundingClientRect().height,
          };
        });
        expect(styles.height).toBeGreaterThanOrEqual(44);
        expect(styles.width).toBeGreaterThanOrEqual(44);
        expect(Number.parseFloat(styles.fontSize)).toBeGreaterThanOrEqual(14);
        const background =
          styles.background === 'rgba(0, 0, 0, 0)' ? content.background : styles.background;
        expect(contrast(styles.color, background)).toBeGreaterThanOrEqual(4.5);
        await control.focus();
        await expect(control).toBeFocused();
      }
      if (locale === 'uk') expect(await page.locator('body').innerText()).not.toMatch(/[ыэъё]/iu);
      await page.locator('body').click({ position: { x: 2, y: 2 } });
      await mkdir(path.join(process.cwd(), '.local'), { recursive: true });
      await page.screenshot({
        path: path.join(process.cwd(), '.local', `notification-email-${locale}-${scheme}.png`),
        fullPage: true,
      });
    });
  }

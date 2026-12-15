import { expect, test } from '@playwright/test';

import { presentationStorageKey } from '@/modules/presentation/visits';

for (const locale of ['ru', 'uk']) {
  test(`${locale} eases desktop wheel steps and respects native scrolling and motion settings`, async ({
    page,
    isMobile,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/' + locale);
    await page.waitForFunction((key) => localStorage.getItem(key), presentationStorageKey);
    const root = page.locator('html');
    const main = page.getByRole('main');
    await expect(root).toHaveCSS('scroll-behavior', 'smooth');

    const nativeStep = () =>
      main.evaluate((node) =>
        node.dispatchEvent(
          new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 120 }),
        ),
      );
    if (isMobile) {
      expect(await nativeStep()).toBe(true);
    } else {
      const recording = await page.evaluateHandle(() => {
        const positions: number[] = [];
        const record = () => positions.push(window.scrollY);
        window.addEventListener('scroll', record);
        return () => {
          window.removeEventListener('scroll', record);
          return positions;
        };
      });
      await page.mouse.move(80, 280);
      await page.mouse.wheel(0, 120);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(120);
      const positions = await recording.evaluate((stop) => stop());
      expect(positions.some((y) => y > 0 && y < 120)).toBe(true);
    }

    const native = await main.evaluate((node) => {
      function wheel(target: Element, options: WheelEventInit) {
        return target.dispatchEvent(
          new WheelEvent('wheel', { bubbles: true, cancelable: true, ...options }),
        );
      }
      const panel = document.createElement('div');
      panel.style.height = '40px';
      panel.style.overflowY = 'auto';
      const child = document.createElement('div');
      child.style.height = '240px';
      panel.append(child);
      node.append(panel);
      const nested = wheel(child, { deltaY: 120 });
      panel.remove();
      return {
        nested,
        fine: wheel(node, { deltaY: 3 }),
        horizontal: wheel(node, { deltaX: 120, deltaY: 90 }),
        zoom: wheel(node, { deltaY: 120, ctrlKey: true }),
      };
    });
    expect(native).toEqual({ nested: true, fine: true, horizontal: true, zoom: true });

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(root).toHaveCSS('scroll-behavior', 'auto');
    await expect.poll(nativeStep).toBe(true);
  });
}

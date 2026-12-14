import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/content.json' with { type: 'json' };
import uk from '../../messages/uk/content.json' with { type: 'json' };
import { presentationStorageKey } from '../../src/modules/presentation/visits';

for (const locale of ['ru', 'uk'] as const) {
  test(`${locale}: course FAQ keeps the conversation readable and links guests to questions`, async ({
    page,
  }) => {
    await page.addInitScript((key) => {
      localStorage.setItem(key, JSON.stringify({ welcomed: true, firstPostDismissed: true }));
    }, presentationStorageKey);
    await page.goto(`/${locale}/courses/demo-voice-room`);
    const { faq, faqChat } = locale === 'ru' ? ru : uk;
    const section = page.getByRole('region', { name: faq, exact: true });
    const log = section.getByRole('log', { name: faqChat.history });
    const choices = section.locator('.chat-faq__questions button');
    const first = choices.first();
    await expect(log).toHaveText(faqChat.greeting);
    await page.evaluate(() => document.fonts.ready);
    await log.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(section).toHaveAttribute('data-visible', 'true', { timeout: 15_000 });
    await expect(page.locator('.content-sticky-cta')).toBeHidden();

    const pane = await log.boundingBox();
    const button = await first.boundingBox();
    if (!pane || !button) throw new Error('Missing course FAQ controls');
    if (page.viewportSize()?.width === 390) {
      expect(button.y).toBeGreaterThanOrEqual(pane.y + pane.height);
      const dock = page.locator('[data-chat]');
      await expect(dock).toBeVisible();
      const left = await dock.evaluate((node) => node.getBoundingClientRect().left);
      const right = await choices.evaluateAll((buttons) =>
        Math.max(...buttons.map((node) => node.getBoundingClientRect().right)),
      );
      expect(right).toBeLessThanOrEqual(left);
      const launcher = dock.getByRole('button');
      await launcher.click();
      await expect(dock).toHaveAttribute('data-chat', 'expanded');
      await page.keyboard.press('Escape');
      await expect(launcher).toBeFocused();
    } else {
      expect(button.x + button.width).toBeLessThanOrEqual(pane.x);
    }
    await expect
      .poll(() =>
        log.evaluate((node) => {
          const { right, bottom } = node.getBoundingClientRect();
          return node.contains(document.elementFromPoint(right - 24, bottom - 24));
        }),
      )
      .toBe(true);
    expect(
      await choices.evaluateAll((elements) =>
        elements.every((element) => {
          const { left, right, height } = element.getBoundingClientRect();
          return left >= 0 && right <= innerWidth && height >= 44;
        }),
      ),
    ).toBe(true);

    const prompts = (await choices.allTextContents()).slice(0, 2);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await first.click();
    await choices.nth(1).click();
    await expect(log.locator('.chat-outgoing')).toContainText(prompts);
    await expect(choices.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await first.click();
    await expect(first).toHaveAttribute('aria-pressed', 'true');
    await expect(log.locator('.chat-turn')).toHaveCount(2);
    await expect(log.locator('.chat-outgoing').first()).toBeInViewport();
    await expect(log.locator('.chat-answer')).toHaveText([/\S/u, /\S/u]);

    const viewport = page.viewportSize();
    if (viewport?.width === 390) {
      for (const size of [{ width: 1440, height: 900 }, viewport]) {
        await page.setViewportSize(size);
        await log.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await expect(section).toHaveAttribute('data-visible', 'true');
        await expect(page.locator('[data-chat]')).toHaveCSS('width', '44px');
        await expect(log.locator('.chat-outgoing')).toContainText(prompts);
      }
    }

    const ask = section.getByRole('link', { name: faqChat.ask });
    const target = `/${locale}/questions#ask`;
    await expect(ask).toHaveAttribute('href', target);
    await ask.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await ask.click();
    await expect(page).toHaveURL(target);
    await expect(page.locator('#ask')).toHaveAttribute('href', `/${locale}/auth/login`);
  });
}

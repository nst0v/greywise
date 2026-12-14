import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/badges.json' with { type: 'json' };
import uk from '../../messages/uk/badges.json' with { type: 'json' };

for (const [locale, copy, title] of [
  ['ru', ru, 'За взятие Эрмесовки'],
  ['uk', uk, 'За взяття Ермесівки'],
] as const) {
  test(`${locale} visitors can inspect the four medals and fashion awards without seeing secrets`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({
      colorScheme: locale === 'ru' ? 'light' : 'dark',
      reducedMotion: 'reduce',
    });
    await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'closed'));
    await page.goto('/' + locale + '/fans');
    const main = page.getByRole('main');
    const medals = main.getByRole('list', { name: copy.medals });
    await expect(medals.getByRole('button')).toHaveCount(4);
    await expect(medals.getByRole('listitem')).toContainText([
      copy.bronze,
      copy.silver,
      copy.gold,
      copy.diamond,
    ]);
    const fashion = main.getByRole('group', { name: copy.fashion });
    await expect(fashion.getByRole('button')).toHaveCount(6);
    await fashion.getByRole('button', { name: new RegExp(title, 'u') }).click();
    const dialog = page.getByRole('dialog', { name: title });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('link', { name: copy.signIn })).toHaveAttribute(
      'href',
      '/' + locale + '/auth/login?returnTo=' + encodeURIComponent('/' + locale + '/fans/badges'),
    );
    await dialog.getByRole('button', { name: copy.close }).click();
    await main.getByRole('link', { name: copy.allBadges }).click();
    await expect(main.getByRole('heading', { name: copy.title, level: 1 })).toBeVisible();
    await expect(main.locator('img[src$="/lock.webp"]')).toHaveCount(3);
    await expect(main.getByRole('button', { name: copy.pin })).toHaveCount(0);
    const awards = main.locator('img[src^="/icons/awards/"]');
    await expect(awards.nth(9)).toBeVisible();
    expect(
      await awards.evaluateAll((images) =>
        images.slice(0, 10).map((img) => img.getAttribute('src')?.split('/').pop()),
      ),
    ).toEqual([
      'bronze.webp',
      'silver.webp',
      'gold.webp',
      'diamond.webp',
      'parcel.webp',
      'keyring.webp',
      'scarf.webp',
      'perfume.webp',
      'birkin.webp',
      'hermesovka.webp',
    ]);
    const trigger = main.getByRole('button', { name: new RegExp(title, 'u') });
    await trigger.focus();
    await page.keyboard.press('Enter');
    const closeup = dialog.locator('img[src$="/large/hermesovka.webp"]');
    await expect
      .poll(() => closeup.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBeGreaterThan(300);
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    const result = await new AxeBuilder({ page })
      .include('main')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(result.violations).toEqual([]);
  });
}

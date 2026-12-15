import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/auth.json' with { type: 'json' };
import uk from '../../messages/uk/auth.json' with { type: 'json' };

for (const [locale, copy] of Object.entries({ ru, uk })) {
  test(`${locale} gender options keep the keyboard highlight inside the row`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: locale === 'ru' ? 'light' : 'dark' });
    await page.goto(`/${locale}/auth/register`);
    const gender = page.getByRole('combobox', { name: copy.gender });
    // Radix populates the selected label when the keyboard handlers are ready.
    await expect(gender).toHaveText(copy.genderUnspecified);
    await gender.press('Enter');
    const first = page.getByRole('option', { name: copy.genderUnspecified });
    await expect(first).toBeFocused();
    const highlight = await first.evaluate((option) => getComputedStyle(option).backgroundColor);
    await page.keyboard.press('ArrowDown');
    const next = page.getByRole('option', { name: copy.genderMale });
    await expect(next).toBeFocused();
    await expect(next).toHaveCSS('background-color', highlight);
    await expect(first).not.toHaveCSS('background-color', highlight);
    await expect(next).toHaveCSS('outline-color', 'rgba(0, 0, 0, 0)');
    await page.keyboard.press('Enter');
    await expect(gender).toHaveText(copy.genderMale);
    await expect(gender).toBeFocused();
  });
}

import { expect } from '@playwright/test';

import ru from '../../messages/ru/auth.json' with { type: 'json' };
import uk from '../../messages/uk/auth.json' with { type: 'json' };

import type { Page } from '@playwright/test';

export async function chooseBirthday(page: Page, locale: 'ru' | 'uk') {
  const copy = locale === 'ru' ? ru : uk;
  for (const [label, value] of [
    [copy.birthDay, '29'],
    [copy.birthMonth, locale === 'ru' ? 'февраля' : 'лютого'],
    [copy.birthYear, '2000'],
  ] as const) {
    const trigger = page.getByRole('combobox', { name: label, exact: true });
    await expect(trigger).toHaveAttribute('aria-required', 'true');
    await trigger.click();
    await page.getByRole('option', { name: value, exact: true }).click();
    await expect(trigger).toHaveText(value);
  }
  await expect(page.locator('input[name="birthDate"]')).toHaveValue('2000-02-29');
}

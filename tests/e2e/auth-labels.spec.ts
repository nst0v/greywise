import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/auth.json' with { type: 'json' };
import uk from '../../messages/uk/auth.json' with { type: 'json' };

for (const [locale, copy] of Object.entries({ ru, uk })) {
  for (const mode of ['login', 'register'] as const) {
    test(`${locale} ${mode} puts the labels inside empty fields and keeps their accessible names`, async ({
      page,
    }) => {
      await page.goto(`/${locale}/auth/${mode}`);
      const email = page.getByLabel(copy.email, { exact: true });
      const password = page.getByLabel(copy.password, { exact: true });
      await expect(email).toHaveAttribute('autocomplete', 'email');
      await expect(password).toHaveAttribute(
        'autocomplete',
        mode === 'login' ? 'current-password' : 'new-password',
      );
      for (const [field, label, value] of [
        [email, copy.email, 'reader@example.invalid'],
        [password, copy.password, 'test input'],
      ] as const) {
        await expect(field).toHaveAttribute('placeholder', label);
        await expect(field).toHaveAccessibleName(label);
        await expect(field).toHaveAttribute('required', '');
        const labelLayout = await field.evaluate((input: HTMLInputElement) => ({
          hidden: input.labels?.[0]?.classList.contains('sr-only'),
          gap:
            input.getBoundingClientRect().top -
            (input.parentElement?.getBoundingClientRect().top ?? 0),
        }));
        expect(labelLayout.hidden).toBe(true);
        expect(labelLayout.gap).toBeCloseTo(0, 1);
        await field.fill(value);
        await expect(field).toHaveAccessibleName(label);
      }
      if (mode === 'register') {
        await expect(password).toHaveAccessibleDescription(copy.passwordHint);
        await expect(page.getByText(copy.passwordHint, { exact: true })).toBeVisible();
      }
    });
  }
}

import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/auth.json' with { type: 'json' };
import uk from '../../messages/uk/auth.json' with { type: 'json' };
import { chooseBirthday } from '../helpers/registration';

for (const [locale, copy] of [
  ['ru', ru],
  ['uk', uk],
] as const) {
  test(`${locale} login puts the labels inside empty fields and keeps their accessible names`, async ({
    page,
  }) => {
    await page.goto(`/${locale}/auth/login`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(copy.loginTitle);
    const main = page.getByRole('main');
    await expect(main.locator(':scope > p')).toHaveCount(0);
    await expect(main.getByRole('link', { name: copy.register, exact: true })).toHaveAttribute(
      'href',
      `/${locale}/auth/register`,
    );
    await expect(
      main.locator('form').getByRole('link', { name: copy.forgotPassword, exact: true }),
    ).toHaveAttribute('href', `/${locale}/auth/forgot`);
    const email = page.getByLabel(copy.email, { exact: true });
    const password = page.getByLabel(copy.password, { exact: true });
    await expect(email).toHaveAttribute('autocomplete', 'email');
    await expect(password).toHaveAttribute('autocomplete', 'current-password');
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
  });

  test(`${locale} registration keeps every label visible after filling the profile`, async ({
    page,
  }) => {
    await page.goto(`/${locale}/auth/register`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(copy.registerTitle);
    const form = page.locator('main form');
    await expect(form.locator(':scope > p')).toHaveCount(0);
    await expect(form).not.toContainText(copy.nicknameHint);
    await expect(form).not.toContainText(copy.passwordHint);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    for (const [label, value, purpose] of [
      [copy.email, 'reader@example.invalid', 'email'],
      [copy.registerNickname, 'reader_abc', 'nickname'],
      [copy.password, 'test input', 'new-password'],
      [copy.passwordConfirm, 'test input', 'new-password'],
      [copy.instagram, '@reader_abc', 'off'],
    ] as const) {
      const field = form.getByLabel(label, { exact: true });
      const caption = form.getByText(label, { exact: true });
      await expect(field).toHaveAttribute('autocomplete', purpose);
      await expect(field).toHaveAccessibleName(label);
      if (label === copy.instagram) await expect(field).not.toHaveAttribute('required');
      else await expect(field).toHaveAttribute('required', '');
      await expect(field).toHaveAccessibleDescription('');
      await expect(caption).toBeVisible();
      await field.fill(value);
      await expect(caption).toBeVisible();
      await expect(caption).not.toHaveClass(/sr-only/u);
      await expect(field).toHaveAccessibleName(label);
    }
    await expect(form.getByRole('combobox', { name: copy.gender })).toHaveText(
      copy.genderUnspecified,
    );
    await chooseBirthday(page, locale);
    await expect(form.getByRole('group', { name: copy.birthDate })).toBeVisible();
  });
}

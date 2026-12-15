import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/auth.json' with { type: 'json' };
import uk from '../../messages/uk/auth.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';
import { chooseBirthday } from '../helpers/registration';

for (const [locale, copy] of [
  ['ru', ru],
  ['uk', uk],
] as const) {
  test(`${locale} registration keeps invalid data local and explains each consent`, async ({
    page,
    isMobile,
  }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 700 });
    await page.emulateMedia({ colorScheme: locale === 'ru' ? 'light' : 'dark' });
    const submissions: string[] = [];
    await page.route('**/api/auth/register', (route) => {
      submissions.push(route.request().url());
      return route.abort();
    });
    await page.goto(`/${locale}/auth/register`);
    const form = page.locator('main form');
    await expect(form).toHaveAttribute('novalidate', '');
    const send = form.getByRole('button', { name: copy.sendCode });
    const email = form.getByLabel(copy.email, { exact: true });
    const day = form.getByRole('combobox', { name: copy.birthDay, exact: true });
    const pd = form.getByRole('checkbox', { name: copy.consentPd });
    const rules = form.getByRole('checkbox', { name: copy.consentRules });
    await send.click();
    await expect(email).toBeFocused();
    await expect(email).toHaveAccessibleDescription(copy.errors.emailRequired);
    await expect(day).toHaveAccessibleDescription(copy.errors.birthDateRequired);
    await expect(pd).toHaveAccessibleDescription(copy.errors.consentPdRequired);
    await expect(rules).toHaveAccessibleDescription(copy.errors.consentRulesRequired);
    await expect(form.getByRole('alert')).toHaveCount(7);
    await email.fill('test@');
    await expect(email).toHaveAccessibleDescription(copy.invalidEmail);
    await email.fill('reader@example.invalid');
    await form.getByLabel(copy.registerNickname, { exact: true }).fill('fan_29');
    const password = form.getByLabel(copy.password, { exact: true });
    await password.fill('short');
    await expect(password).toHaveAccessibleDescription(copy.errors.passwordLength);
    await password.fill('a long test value');
    const repeat = form.getByLabel(copy.passwordConfirm, { exact: true });
    await repeat.fill('a different value');
    await expect(repeat).toHaveAccessibleDescription(copy.errors.passwordMismatch);
    await pd.check();
    await expect(pd).toHaveAttribute('aria-invalid', 'false');
    await send.click();
    await expect(day).toBeFocused();
    await chooseBirthday(page, locale);
    const year = form.getByRole('combobox', { name: copy.birthYear });
    await year.click();
    await page.getByRole('option', { name: '2001', exact: true }).click();
    await expect(day).toHaveAccessibleDescription(copy.errors.invalidBirthDate);
    await day.click();
    await expect(page.getByRole('option', { name: '29', exact: true })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await page.getByRole('option', { name: '28', exact: true }).click();
    await expect(day).toHaveAttribute('aria-invalid', 'false');
    await repeat.fill('a long test value');
    const instagram = form.getByLabel(copy.instagram, { exact: true });
    await instagram.fill('https://example.invalid');
    await send.click();
    await expect(instagram).toBeFocused();
    await expect(instagram).toHaveAccessibleDescription(copy.errors.invalidInstagram);
    await instagram.fill('@reader_abc');
    await send.click();
    await expect(rules).toBeFocused();
    await expect(form.getByRole('alert')).toHaveCount(1);
    expect(submissions).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await expectAccessible(page);
    await rules.check();
    await expect(form.getByRole('alert')).toHaveCount(0);
  });

  test(`${locale} sign-in shows inline errors and offers registration and recovery`, async ({
    page,
  }) => {
    await page.route('**/api/auth/login', (route) =>
      route.fulfill({
        status: 401,
        json: { ok: false, error: 'credentials' },
      }),
    );
    await page.goto(`/${locale}/auth/login`);
    const main = page.getByRole('main');
    const submit = main.getByRole('button', { name: copy.signIn, exact: true });
    await submit.click();
    await expect(main.getByLabel(copy.email, { exact: true })).toBeFocused();
    await expect(main.getByRole('alert')).toHaveCount(2);
    await main.getByLabel(copy.email, { exact: true }).fill('reader@example.invalid');
    await main.getByLabel(copy.password, { exact: true }).fill('test input');
    await submit.click();
    await expect(main.getByRole('alert')).toHaveText(copy.errors.credentials);
    await main.getByRole('link', { name: copy.forgotPassword }).click();
    await expect(page).toHaveURL(`/${locale}/auth/forgot`);
    await main.getByRole('link', { name: copy.backToLogin }).click();
    await main.getByRole('link', { name: copy.register }).click();
    await expect(page).toHaveURL(`/${locale}/auth/register`);
  });
}

test('server errors focus the relevant field and edits retain the registration details', async ({
  page,
}) => {
  const failures = ['nicknameTaken', 'breachedPassword'];
  await page.route('**/api/auth/register', (route) => {
    expect(route.request().postDataJSON()).toMatchObject({
      birthDate: '2000-02-29',
      consentPd: true,
      consentRules: true,
    });
    const error = failures.shift();
    return route.fulfill(
      error ? { status: 400, json: { ok: false, error } } : { json: { ok: true, sent: true } },
    );
  });
  const confirmations: string[] = [];
  await page.route('**/api/auth/confirm-registration', (route) => {
    confirmations.push(route.request().url());
    return route.fulfill({ status: 400, json: { ok: false, error: 'invalidCode' } });
  });
  await page.goto('/ru/auth/register');
  const form = page.locator('main form');
  const nickname = form.getByLabel(ru.registerNickname, { exact: true });
  const password = form.getByLabel(ru.password, { exact: true });
  const repeat = form.getByLabel(ru.passwordConfirm, { exact: true });
  const send = form.getByRole('button', { name: ru.sendCode });
  await form.getByLabel(ru.email, { exact: true }).fill('reader@example.invalid');
  await nickname.fill('user_1234');
  await chooseBirthday(page, 'ru');
  await password.fill('a long test value');
  await repeat.fill('a long test value');
  await form.getByRole('checkbox', { name: ru.consentPd }).check();
  await form.getByRole('checkbox', { name: ru.consentRules }).check();
  await send.click();
  await expect(nickname).toBeFocused();
  await expect(nickname).toHaveAccessibleDescription(ru.errors.nicknameTaken);
  await nickname.fill('user_2345');
  await send.click();
  await expect(form).toHaveAttribute('aria-busy', 'false');
  await expect(password).toBeEnabled();
  await expect(password).toBeFocused();
  await expect(password).toHaveAccessibleDescription(ru.errors.breachedPassword);
  await password.fill('updated long test value');
  await expect(repeat).toHaveAccessibleDescription(ru.errors.passwordMismatch);
  await repeat.fill('updated long test value');
  await send.click();
  const code = form.getByLabel(ru.registrationCode);
  await expect(code).toBeFocused();
  await code.fill('01ab');
  const verify = form.getByRole('button', { name: ru.verifyEmail });
  await verify.click();
  await expect(code).toHaveAccessibleDescription(ru.errors.codeFormat);
  expect(confirmations).toHaveLength(0);
  await code.fill('012345');
  await verify.click();
  await expect(code).toHaveAccessibleDescription(ru.errors.invalidCode);
  await expect(code).toBeFocused();
  expect(confirmations).toHaveLength(1);
  await form.getByRole('button', { name: ru.editEmail }).click();
  await expect(nickname).toHaveValue('user_2345');
  await expect(form.locator('[name="birthDate"]')).toHaveValue('2000-02-29');
  await expect(form.getByRole('alert')).toHaveCount(0);
});

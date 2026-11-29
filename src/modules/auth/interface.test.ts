import { describe, expect, it } from 'vitest';

import { getAuthInterface } from './interface';

describe('localized authentication contract', () => {
  it.each(['ru', 'uk'] as const)('returns native %s copy and validation', async (locale) => {
    const auth = await getAuthInterface(locale);
    expect(auth.copy.signIn).toBe(locale === 'uk' ? 'Увійти' : 'Войти');
    expect(
      auth.credentials.safeParse({ email: 'fan@example.test', password: 'a'.repeat(12) }).success,
    ).toBe(true);
    const invalid = auth.credentials.safeParse({ email: 'wrong', password: 'short' });
    expect(invalid.success).toBe(false);
    if (invalid.success) return;
    expect(invalid.error.issues.map((issue) => issue.message)).toEqual(
      locale === 'uk'
        ? ['Перевір адресу пошти.', 'Потрібно щонайменше 12 символів.']
        : ['Проверь адрес почты.', 'Нужно не меньше 12 символов.'],
    );
  });
});

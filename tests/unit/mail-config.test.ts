import { afterEach, expect, it, vi } from 'vitest';

const configuration = vi.hoisted(() => ({
  NODE_ENV: 'production',
  SMTP_HOST: 'smtp.example.invalid',
  SMTP_PORT: 587,
  SMTP_USER: undefined,
  SMTP_PASSWORD: undefined,
}));
vi.mock('@/lib/env', () => ({ env: configuration }));
const original = { ...configuration };
afterEach(() => {
  Object.assign(configuration, original);
  vi.resetModules();
});

it.each([
  ['production', 'smtp.example.invalid', true],
  ['production', '127.0.0.1', false],
  ['development', 'mailpit', false],
] as const)(
  'uses an encrypted external SMTP transport in %s at %s',
  async (mode, host, required) => {
    configuration.NODE_ENV = mode;
    configuration.SMTP_HOST = host;
    const { smtpTransportOptions } = await import('@/lib/mail');
    expect(smtpTransportOptions.requireTLS).toBe(required);
    expect(smtpTransportOptions).toMatchObject({
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      dnsTimeout: 5000,
      socketTimeout: 10_000,
    });
  },
);

it('uses implicit TLS for the REG.RU mailbox and no authentication on local Mailpit', async () => {
  const password = crypto.randomUUID();
  const user = 'contact@greywiese.site';
  Object.assign(configuration, {
    NODE_ENV: 'production',
    SMTP_HOST: 'mail.hosting.reg.ru',
    SMTP_PORT: 465,
    SMTP_USER: user,
    SMTP_PASSWORD: password,
  });
  const remote = await import('@/lib/mail');
  expect(remote.smtpTransportOptions).toMatchObject({
    secure: true,
    requireTLS: true,
    auth: { user, pass: password },
  });
  vi.resetModules();
  Object.assign(configuration, {
    NODE_ENV: 'development',
    SMTP_HOST: '127.0.0.1',
    SMTP_PORT: 1025,
    SMTP_USER: undefined,
    SMTP_PASSWORD: undefined,
  });
  const local = await import('@/lib/mail');
  expect(local.smtpTransportOptions).toMatchObject({ secure: false, requireTLS: false });
  expect(local.smtpTransportOptions).not.toHaveProperty('auth');
});

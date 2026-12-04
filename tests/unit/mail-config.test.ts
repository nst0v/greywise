import { afterEach, expect, it, vi } from 'vitest';

const configuration = vi.hoisted(() => ({
  NODE_ENV: 'production',
  SMTP_HOST: 'smtp.example.invalid',
  SMTP_PORT: 587,
  SMTP_USER: undefined,
  SMTP_PASSWORD: undefined,
}));
vi.mock('@/lib/env', () => ({ env: configuration }));
afterEach(() => vi.resetModules());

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

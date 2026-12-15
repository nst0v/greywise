import { describe, expect, it } from 'vitest';

import { parseEnvironment } from '@/lib/env.schema';

const valid = {
  NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
  DATABASE_URI: 'postgresql://user:password@127.0.0.1:5432/test',
  REDIS_URL: 'redis://127.0.0.1:6379',
  PAYLOAD_SECRET: 'a'.repeat(32),
  S3_ENDPOINT: 'http://127.0.0.1:9000',
  S3_REGION: 'us-east-1',
  S3_BUCKET_MEDIA: 'media',
  S3_BUCKET_PRIVATE: 'private',
  S3_ACCESS_KEY_ID: 'test-access-key',
  S3_SECRET_ACCESS_KEY: 'b'.repeat(32),
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: '1025',
  SMTP_FROM_ADDRESS: 'portal@localhost.test',
  SMTP_FROM_NAME: 'greywiese',
  PAYMENTS_DEFAULT_PROVIDER: 'fake',
};

describe('environment configuration', () => {
  it('keeps the public demo notice enabled unless explicitly disabled', () => {
    expect(parseEnvironment(valid).SHOW_PUBLIC_DEMO_NOTICE).toBe(true);
    expect(
      parseEnvironment({ ...valid, NODE_ENV: 'production', SHOW_PUBLIC_DEMO_NOTICE: 'false' }),
    ).toMatchObject({ SHOW_PUBLIC_DEMO_NOTICE: false, PAYMENTS_MODE: 'test' });
    expect(() => parseEnvironment({ ...valid, SHOW_PUBLIC_DEMO_NOTICE: 'off' })).toThrow(
      'SHOW_PUBLIC_DEMO_NOTICE',
    );
  });

  it('requires an explicit deployed release when server error monitoring is configured', () => {
    expect(() =>
      parseEnvironment({ ...valid, SENTRY_DSN: 'https://key@sentry.invalid/1' }),
    ).toThrow('SENTRY_RELEASE');
    expect(
      parseEnvironment({
        ...valid,
        SENTRY_DSN: 'https://key@sentry.invalid/1',
        SENTRY_RELEASE: 'test-commit-sha',
      }).SENTRY_RELEASE,
    ).toBe('test-commit-sha');
  });
  it('can disable automatic jobs for local production verification without changing authentication', () => {
    expect(parseEnvironment(valid).PAYLOAD_JOBS_AUTORUN).toBe(true);
    expect(
      parseEnvironment({ ...valid, NODE_ENV: 'production', PAYLOAD_JOBS_AUTORUN: 'false' }),
    ).toMatchObject({ NODE_ENV: 'production', PAYLOAD_JOBS_AUTORUN: false });
    expect(() => parseEnvironment({ ...valid, PAYLOAD_JOBS_AUTORUN: 'invalid' })).toThrow(
      /PAYLOAD_JOBS_AUTORUN/u,
    );
  });

  it('parses local infrastructure and leaves optional integrations disabled', () => {
    const result = parseEnvironment({ ...valid, TELEGRAM_BOT_TOKEN: '', SENTRY_DSN: '' });
    expect(result.SMTP_PORT).toBe(1025);
    expect(result.NODE_ENV).toBe('development');
    expect(result.TELEGRAM_BOT_TOKEN).toBeUndefined();
    expect(result.SENTRY_DSN).toBeUndefined();
    expect(result.S3_READ_ONLY_DIR).toBeUndefined();
    expect(parseEnvironment({ ...valid, S3_READ_ONLY_DIR: '' }).S3_READ_ONLY_DIR).toBeUndefined();
    expect(parseEnvironment({ ...valid, S3_READ_ONLY_DIR: '/srv/snapshot' }).S3_READ_ONLY_DIR).toBe(
      '/srv/snapshot',
    );
  });

  it('bounds the database pool without changing the existing default', () => {
    expect(parseEnvironment(valid).DATABASE_POOL_MAX).toBe(10);
    expect(parseEnvironment({ ...valid, DATABASE_POOL_MAX: '4' }).DATABASE_POOL_MAX).toBe(4);
    for (const raw of ['0', '1', '3.2', '101', 'wrong']) {
      expect(() => parseEnvironment({ ...valid, DATABASE_POOL_MAX: raw })).toThrow(
        /DATABASE_POOL_MAX/u,
      );
    }
  });

  it('names invalid fields without disclosing their configured values', () => {
    const invalidSecret = 'do-not-print-this';
    expect(() => parseEnvironment({ ...valid, PAYLOAD_SECRET: invalidSecret })).toThrow(
      /PAYLOAD_SECRET/u,
    );
    try {
      parseEnvironment({ ...valid, PAYLOAD_SECRET: invalidSecret });
    } catch (error) {
      expect(String(error)).not.toContain(invalidSecret);
    }
  });

  it.each([
    ['DATABASE_URI', 'https://example.test'],
    ['REDIS_URL', 'https://example.test'],
    ['S3_ENDPOINT', 'ftp://example.test'],
    ['S3_READ_ONLY_DIR', 'archive'],
    ['S3_READ_ONLY_DIR', '/'],
    ['S3_READ_ONLY_DIR', '/srv/../site'],
    ['SMTP_PORT', '65536'],
    ['SMTP_FROM_ADDRESS', 'invalid'],
    ['PAYMENTS_DEFAULT_PROVIDER', 'yookassa'],
    ['SENTRY_DSN', 'invalid'],
    ['S3_BUCKET_PRIVATE', 'media'],
  ])('rejects invalid %s', (key, value) => {
    expect(() => parseEnvironment({ ...valid, [key]: value })).toThrow(key);
  });

  it('requires complete Telegram configuration and valid credentials', () => {
    expect(() => parseEnvironment({ ...valid, TELEGRAM_BOT_TOKEN: 'token' })).toThrow(
      /all Telegram/u,
    );
    expect(() =>
      parseEnvironment({
        ...valid,
        TELEGRAM_BOT_TOKEN: 'invalid',
        TELEGRAM_BOT_USERNAME: '@invalid',
        TELEGRAM_WEBHOOK_SECRET: 'short',
      }),
    ).toThrow(/Telegram/u);
    expect(
      parseEnvironment({
        ...valid,
        TELEGRAM_BOT_TOKEN: `123456:${'a'.repeat(24)}`,
        TELEGRAM_BOT_USERNAME: 'greywiese_test_bot',
        TELEGRAM_WEBHOOK_SECRET: 's'.repeat(32),
      }).TELEGRAM_BOT_USERNAME,
    ).toBe('greywiese_test_bot');
  });

  it('rejects incomplete SMTP and payment credentials and live payment keys', () => {
    expect(() => parseEnvironment({ ...valid, SMTP_USER: 'user' })).toThrow(/SMTP_USER/u);
    expect(() => parseEnvironment({ ...valid, YOOKASSA_SHOP_ID: '123' })).toThrow(
      /YOOKASSA_SHOP_ID/u,
    );
    expect(() =>
      parseEnvironment({ ...valid, YOOKASSA_SHOP_ID: 'invalid', YOOKASSA_SECRET_KEY: 'live_key' }),
    ).toThrow(/Only test keys/u);
    expect(
      parseEnvironment({ ...valid, YOOKASSA_SHOP_ID: '123', YOOKASSA_SECRET_KEY: 'test_key' })
        .PAYMENTS_DEFAULT_PROVIDER,
    ).toBe('fake');
  });

  it('requires provider credentials and matching test/live keys before selecting configured payments', () => {
    expect(() => parseEnvironment({ ...valid, PAYMENTS_DEFAULT_PROVIDER: 'configured' })).toThrow(
      /credentials/u,
    );
    expect(() => parseEnvironment({ ...valid, PAYMENTS_MODE: 'live' })).toThrow(
      /configured providers/u,
    );
    expect(() =>
      parseEnvironment({
        ...valid,
        STRIPE_SECRET_KEY: 'sk_live_example',
        STRIPE_WEBHOOK_SECRET: 'whsec_example',
      }),
    ).toThrow(/match payment mode/u);
    expect(() => parseEnvironment({ ...valid, GENERIC_UA_MERCHANT_ID: 'merchant' })).toThrow(
      /GENERIC_UA_MERCHANT_ID/u,
    );
    const configured = {
      ...valid,
      PAYMENTS_DEFAULT_PROVIDER: 'configured',
      STRIPE_SECRET_KEY: 'sk_test_example',
      STRIPE_WEBHOOK_SECRET: 'whsec_example',
      YOOKASSA_SHOP_ID: '123',
      YOOKASSA_SECRET_KEY: 'test_example',
    };
    expect(parseEnvironment(configured).PAYMENTS_MODE).toBe('test');
    expect(
      parseEnvironment({
        ...configured,
        PAYMENTS_MODE: 'live',
        STRIPE_SECRET_KEY: 'sk_live_example',
        YOOKASSA_SECRET_KEY: 'live_example',
      }).PAYMENTS_MODE,
    ).toBe('live');
  });

  it('requires HTTPS for production while permitting built-app localhost tests', () => {
    expect(() =>
      parseEnvironment({
        ...valid,
        NODE_ENV: 'production',
        NEXT_PUBLIC_SITE_URL: 'http://example.test',
      }),
    ).toThrow(/HTTPS/u);
    expect(parseEnvironment({ ...valid, NODE_ENV: 'production' }).NODE_ENV).toBe('production');
    expect(
      parseEnvironment({
        ...valid,
        NODE_ENV: 'production',
        NEXT_PUBLIC_SITE_URL: 'https://example.test',
      }).NEXT_PUBLIC_SITE_URL,
    ).toBe('https://example.test');
  });
});

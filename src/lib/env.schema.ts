import { z } from 'zod';

const optionalText = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().trim().min(1).optional(),
);
const secret = z.string().min(32);
const endpoint = z.url().refine((value) => /^https?:\/\//u.test(value), {
  message: 'Must use http:// or https://',
});
const optionalUrl = z.preprocess(
  (value) => (value === '' ? undefined : value),
  endpoint.optional(),
);
const bucket = z.string().regex(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/u);

export const environmentSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    NEXT_PUBLIC_SITE_URL: endpoint,
    SHOW_PUBLIC_DEMO_NOTICE: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    TRUST_PROXY_HEADERS: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    DATABASE_URI: z.url().refine((value) => /^postgres(?:ql)?:\/\//u.test(value), {
      message: 'Must use a PostgreSQL connection URL',
    }),
    DATABASE_POOL_MAX: z.coerce.number().int().min(2).max(100).default(10),
    REDIS_URL: z.url().refine((value) => /^rediss?:\/\//u.test(value), {
      message: 'Must use redis:// or rediss://',
    }),
    PAYLOAD_SECRET: secret,
    PAYLOAD_JOBS_AUTORUN: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    S3_READ_ONLY_DIR: optionalText.refine(
      (value) =>
        !value ||
        (value.startsWith('/') &&
          value.split('/').some(Boolean) &&
          !value.split('/').some((part) => part === '.' || part === '..')),
      { message: 'Set an absolute path to the private snapshot directory' },
    ),
    S3_ENDPOINT: endpoint,
    S3_REGION: z.string().min(1),
    S3_BUCKET_MEDIA: bucket,
    S3_BUCKET_PRIVATE: bucket,
    S3_ACCESS_KEY_ID: z.string().min(3),
    S3_SECRET_ACCESS_KEY: z.string().min(16),
    SMTP_HOST: z.string().min(1),
    SMTP_PORT: z.coerce.number().int().min(1).max(65_535),
    SMTP_USER: optionalText,
    SMTP_PASSWORD: optionalText,
    SMTP_FROM_ADDRESS: z.email(),
    SMTP_FROM_NAME: z.string().min(1),
    TELEGRAM_BOT_TOKEN: optionalText,
    TELEGRAM_BOT_USERNAME: optionalText,
    TELEGRAM_WEBHOOK_SECRET: optionalText,
    VK_CLIENT_ID: optionalText,
    VK_REDIRECT_URI: optionalUrl,
    PAYMENTS_DEFAULT_PROVIDER: z.enum(['fake', 'configured']).default('fake'),
    PAYMENTS_MODE: z.enum(['test', 'live']).default('test'),
    PAYMENTS_EUR_PROVIDER: z.enum(['fake', 'stripe']).default('stripe'),
    PAYMENTS_RUB_PROVIDER: z.enum(['fake', 'yookassa']).default('yookassa'),
    PAYMENTS_UAH_PROVIDER: z.enum(['fake', 'genericUa']).default('genericUa'),
    YOOKASSA_SHOP_ID: optionalText,
    YOOKASSA_SECRET_KEY: optionalText,
    YOOKASSA_VAT_CODE: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.coerce.number().int().min(1).max(12).optional(),
    ),
    YOOKASSA_TAX_SYSTEM_CODE: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.coerce.number().int().min(1).max(6).optional(),
    ),
    STRIPE_SECRET_KEY: optionalText,
    STRIPE_WEBHOOK_SECRET: optionalText,
    GENERIC_UA_MERCHANT_ID: optionalText,
    GENERIC_UA_API_KEY: optionalText,
    FFMPEG_PATH: z.string().min(1).default('ffmpeg'),
    FFPROBE_PATH: z.string().min(1).default('ffprobe'),
    HEIF_CONVERT_PATH: z.string().min(1).default('heif-convert'),
    SENTRY_DSN: optionalUrl,
    SENTRY_RELEASE: optionalText,
  })
  .superRefine((value, context) => {
    if (value.SENTRY_DSN && !value.SENTRY_RELEASE) {
      context.addIssue({
        code: 'custom',
        path: ['SENTRY_RELEASE'],
        message: 'Set the deployed commit SHA when enabling Sentry',
      });
    }
    if (value.S3_BUCKET_MEDIA === value.S3_BUCKET_PRIVATE) {
      context.addIssue({
        code: 'custom',
        path: ['S3_BUCKET_PRIVATE'],
        message: 'Protected media must use a different bucket',
      });
    }

    const telegram = [
      value.TELEGRAM_BOT_TOKEN,
      value.TELEGRAM_BOT_USERNAME,
      value.TELEGRAM_WEBHOOK_SECRET,
    ];
    if (telegram.some(Boolean) && !telegram.every(Boolean)) {
      context.addIssue({
        code: 'custom',
        path: ['TELEGRAM_BOT_TOKEN'],
        message: 'Set all Telegram settings together or leave all blank',
      });
    }
    if (value.TELEGRAM_BOT_TOKEN && !/^\d+:[A-Za-z0-9_-]{20,}$/u.test(value.TELEGRAM_BOT_TOKEN)) {
      context.addIssue({
        code: 'custom',
        path: ['TELEGRAM_BOT_TOKEN'],
        message: 'Must be a Telegram bot token',
      });
    }
    if (
      value.TELEGRAM_BOT_USERNAME &&
      !/^[A-Za-z0-9_]{5,32}bot$/iu.test(value.TELEGRAM_BOT_USERNAME)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['TELEGRAM_BOT_USERNAME'],
        message: 'Must be a Telegram bot username without @',
      });
    }
    if (
      value.TELEGRAM_WEBHOOK_SECRET &&
      !/^[A-Za-z0-9_-]{32,256}$/u.test(value.TELEGRAM_WEBHOOK_SECRET)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['TELEGRAM_WEBHOOK_SECRET'],
        message: 'Use 32–256 letters, numbers, underscores or hyphens',
      });
    }
    if (Boolean(value.SMTP_USER) !== Boolean(value.SMTP_PASSWORD)) {
      context.addIssue({
        code: 'custom',
        path: ['SMTP_USER'],
        message: 'SMTP username and password must be set together',
      });
    }
    if (Boolean(value.VK_CLIENT_ID) !== Boolean(value.VK_REDIRECT_URI)) {
      context.addIssue({
        code: 'custom',
        path: ['VK_CLIENT_ID'],
        message: 'Set both VK ID settings together or leave both blank',
      });
    }
    if (Boolean(value.YOOKASSA_SHOP_ID) !== Boolean(value.YOOKASSA_SECRET_KEY)) {
      context.addIssue({
        code: 'custom',
        path: ['YOOKASSA_SHOP_ID'],
        message: 'YooKassa shop ID and key must be set together',
      });
    }
    if (value.YOOKASSA_SHOP_ID && !/^\d+$/u.test(value.YOOKASSA_SHOP_ID)) {
      context.addIssue({
        code: 'custom',
        path: ['YOOKASSA_SHOP_ID'],
        message: 'YooKassa shop ID must contain only digits',
      });
    }
    if (
      value.PAYMENTS_MODE === 'test' &&
      value.YOOKASSA_SECRET_KEY &&
      !value.YOOKASSA_SECRET_KEY.startsWith('test_')
    ) {
      context.addIssue({
        code: 'custom',
        path: ['YOOKASSA_SECRET_KEY'],
        message: 'Only test keys are accepted',
      });
    }
    if (Boolean(value.STRIPE_SECRET_KEY) !== Boolean(value.STRIPE_WEBHOOK_SECRET)) {
      context.addIssue({
        code: 'custom',
        path: ['STRIPE_SECRET_KEY'],
        message: 'Set Stripe API and webhook secrets together',
      });
    }
    if (
      value.STRIPE_SECRET_KEY &&
      !value.STRIPE_SECRET_KEY.startsWith(value.PAYMENTS_MODE === 'test' ? 'sk_test_' : 'sk_live_')
    ) {
      context.addIssue({
        code: 'custom',
        path: ['STRIPE_SECRET_KEY'],
        message: 'Stripe key must match payment mode',
      });
    }
    if (value.STRIPE_WEBHOOK_SECRET && !value.STRIPE_WEBHOOK_SECRET.startsWith('whsec_')) {
      context.addIssue({
        code: 'custom',
        path: ['STRIPE_WEBHOOK_SECRET'],
        message: 'Invalid Stripe webhook secret format',
      });
    }
    if (Boolean(value.GENERIC_UA_MERCHANT_ID) !== Boolean(value.GENERIC_UA_API_KEY)) {
      context.addIssue({
        code: 'custom',
        path: ['GENERIC_UA_MERCHANT_ID'],
        message: 'Set both generic UA credentials together',
      });
    }
    if (value.PAYMENTS_MODE === 'live') {
      if (
        value.PAYMENTS_DEFAULT_PROVIDER !== 'configured' ||
        [
          value.PAYMENTS_EUR_PROVIDER,
          value.PAYMENTS_RUB_PROVIDER,
          value.PAYMENTS_UAH_PROVIDER,
        ].includes('fake')
      ) {
        context.addIssue({
          code: 'custom',
          path: ['PAYMENTS_DEFAULT_PROVIDER'],
          message: 'Live mode requires configured providers',
        });
      }
      if (value.YOOKASSA_SECRET_KEY?.startsWith('test_')) {
        context.addIssue({
          code: 'custom',
          path: ['YOOKASSA_SECRET_KEY'],
          message: 'Live mode requires a live YooKassa key',
        });
      }
    }
    if (value.PAYMENTS_DEFAULT_PROVIDER === 'configured') {
      if (
        value.PAYMENTS_EUR_PROVIDER === 'stripe' &&
        (!value.STRIPE_SECRET_KEY || !value.STRIPE_WEBHOOK_SECRET)
      ) {
        context.addIssue({
          code: 'custom',
          path: ['STRIPE_SECRET_KEY'],
          message: 'Configured EUR payments require Stripe credentials',
        });
      }
      if (
        value.PAYMENTS_RUB_PROVIDER === 'yookassa' &&
        (!value.YOOKASSA_SHOP_ID || !value.YOOKASSA_SECRET_KEY)
      ) {
        context.addIssue({
          code: 'custom',
          path: ['YOOKASSA_SHOP_ID'],
          message: 'Configured RUB payments require YooKassa credentials',
        });
      }
    }
    if (value.NODE_ENV === 'production' && !value.NEXT_PUBLIC_SITE_URL.startsWith('https://')) {
      const hostname = new URL(value.NEXT_PUBLIC_SITE_URL).hostname;
      if (!['localhost', '127.0.0.1', '[::1]'].includes(hostname)) {
        context.addIssue({
          code: 'custom',
          path: ['NEXT_PUBLIC_SITE_URL'],
          message: 'Production site URLs must use HTTPS',
        });
      }
    }
  });

export type Environment = z.infer<typeof environmentSchema>;

export function parseEnvironment(raw: Record<string, unknown>): Environment {
  const result = environmentSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}\nCheck .env.example.`);
  }
  return result.data;
}

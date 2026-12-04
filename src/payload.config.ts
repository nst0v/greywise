import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { postgresAdapter } from '@payloadcms/db-postgres';
import { nodemailerAdapter } from '@payloadcms/email-nodemailer';
import { s3Storage } from '@payloadcms/storage-s3';
import { buildConfig } from 'payload';
import sharp from 'sharp';

import { portalCollections } from './collections';
import { Users } from './collections/Users';
import { SiteSettings } from './globals/SiteSettings';
import { defaultLocale, localeConfig, locales } from './i18n/config';
import { payloadLanguages } from './i18n/generated-payload-languages';
import { env } from './lib/env';
import { accountTasks, registerAccountListeners } from './modules/account/jobs';
import { retentionTasks } from './modules/account/retention-jobs';
import { advertisingTasks, registerAdvertisingListeners } from './modules/advertising/jobs';
import { analyticsTasks, registerAnalyticsListeners } from './modules/analytics/jobs';
import { installSessionGuard } from './modules/auth/strategy';
import { registerBadgeListeners } from './modules/badges/events';
import { badgeTasks } from './modules/badges/jobs';
import { fanContestTasks, registerFanContestListeners } from './modules/fan-creations/contest-jobs';
import { registerFanUploadListeners } from './modules/fan-uploads/events';
import { fanUploadTasks } from './modules/fan-uploads/jobs';
import { registerForumListeners } from './modules/forum/events';
import { forumTasks } from './modules/forum/jobs';
import { hasAdminRole } from './modules/identity/policies';
import { registerSubscriptionListener } from './modules/identity/subscriptions';
import { moderationTasks, registerModerationListeners } from './modules/moderation/jobs';
import {
  notificationTasks,
  registerNotificationDeliveryListeners,
} from './modules/notifications/jobs';
import {
  notificationProducerTasks,
  registerNotificationProducers,
} from './modules/notifications/producer-jobs';
import { paymentTasks } from './modules/payments/jobs';
import { registerSafetyListeners, safetyTasks } from './modules/safety/jobs';
import { registerDomainListeners } from './modules/schema/listeners';
import { registerShopListeners, shopTasks } from './modules/shop/jobs';

const dirname = path.dirname(fileURLToPath(import.meta.url));

export default buildConfig({
  onInit: (payload) => {
    registerDomainListeners();
    registerAdvertisingListeners();
    registerAnalyticsListeners();
    registerNotificationDeliveryListeners();
    registerNotificationProducers();
    registerShopListeners();
    registerBadgeListeners();
    registerForumListeners();
    registerModerationListeners();
    registerSafetyListeners();
    registerFanContestListeners();
    registerFanUploadListeners();
    registerSubscriptionListener();
    registerAccountListeners();
    installSessionGuard(payload);
  },
  admin: {
    user: Users.slug,
    importMap: { baseDir: dirname },
    components: {
      afterNavLinks: [
        '/components/admin/AdminLanguagePreference#AdminLanguagePreference',
        '/components/admin/ModerationNav#ModerationNav',
        '/components/admin/ShopNav#ShopNav',
        '/components/admin/SecurityNav#SecurityNav',
        '/components/admin/AnalyticsNav#AnalyticsNav',
      ],
      views: {
        analytics: {
          Component: '/components/admin/AnalyticsView#AnalyticsView',
          path: '/analytics',
        },
        dashboard: { Component: '/components/admin/AdminDashboard#AdminDashboard' },
        center: { Component: '/components/admin/CenterView#CenterView', path: '/center/:action' },
        support: { Component: '/components/admin/SecurityView#SecurityView', path: '/support' },
        shop: {
          Component: '/components/admin/ShopView#ShopView',
          path: '/shop',
        },
        moderation: {
          Component: '/components/admin/ModerationView#ModerationView',
          path: '/moderation',
        },
      },
    },
  },
  routes: { admin: '/admin' },
  collections: portalCollections,
  globals: [SiteSettings],
  secret: env.PAYLOAD_SECRET,
  serverURL: env.NEXT_PUBLIC_SITE_URL,
  csrf: [env.NEXT_PUBLIC_SITE_URL],
  cors: [env.NEXT_PUBLIC_SITE_URL],
  i18n: { supportedLanguages: payloadLanguages, fallbackLanguage: defaultLocale },
  localization: {
    locales: locales.map((locale) => ({ code: locale, label: localeConfig[locale].name })),
    defaultLocale,
    fallback: true,
  },
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
  db: postgresAdapter({
    pool: {
      connectionString: env.DATABASE_URI,
      connectionTimeoutMillis: 2000,
      statement_timeout: 10000,
      options: '-c timezone=UTC',
    },
    migrationDir: path.resolve(dirname, 'migrations'),
    push: false,
  }),
  sharp,
  logger: {
    options: {
      level: 'info',
      base: { service: 'greywiese-payload' },
      redact: [
        'password',
        'totpSecret',
        'totpRecoveryHashes',
        '*.totpSecret',
        '*.totpRecoveryHashes',
        'token',
        'secret',
        'authorization',
        'cookie',
        'email',
        'phone',
        'address',
        'body',
        'payload',
        '*.email',
        '*.phone',
        '*.password',
        '*.token',
        '*.secret',
        '*.body',
        '*.payload',
        'input',
        'job.input',
        'job.log',
        'job.taskStatus',
        'job.error',
      ],
      serializers: {
        err: (error: unknown) => ({
          type: error instanceof Error ? error.name : 'Error',
          code:
            error && typeof error === 'object' && typeof Reflect.get(error, 'code') === 'string'
              ? Reflect.get(error, 'code')
              : undefined,
        }),
      },
    },
  },
  email: nodemailerAdapter({
    defaultFromAddress: env.SMTP_FROM_ADDRESS,
    defaultFromName: env.SMTP_FROM_NAME,
    skipVerify: true,
    transportOptions: {
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      ...(env.SMTP_USER && env.SMTP_PASSWORD
        ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } }
        : {}),
    },
  }),
  graphQL: { disable: true },
  jobs: {
    shouldAutoRun: () => env.NODE_ENV !== 'test' && env.PAYLOAD_JOBS_AUTORUN,
    access: {
      run: ({ req }) => hasAdminRole(req.user),
      queue: ({ req }) => hasAdminRole(req.user),
    },
    autoRun: [{ cron: '* * * * *', limit: 25, queue: 'default' }],
    tasks: [
      ...notificationTasks,
      ...advertisingTasks,
      ...analyticsTasks,
      ...notificationProducerTasks,
      ...paymentTasks,
      ...shopTasks,
      ...accountTasks,
      ...retentionTasks,
      ...moderationTasks,
      ...safetyTasks,
      ...forumTasks,
      ...fanUploadTasks,
      ...fanContestTasks,
      ...badgeTasks,
    ],
  },
  plugins: [
    s3Storage({
      bucket: env.S3_BUCKET_MEDIA,
      acl: 'private',
      collections: { media: true },
      disableLocalStorage: true,
      config: {
        endpoint: env.S3_ENDPOINT,
        region: env.S3_REGION,
        forcePathStyle: true,
        credentials: {
          accessKeyId: env.S3_ACCESS_KEY_ID,
          secretAccessKey: env.S3_SECRET_ACCESS_KEY,
        },
      },
    }),
    s3Storage({
      bucket: env.S3_BUCKET_PRIVATE,
      acl: 'private',
      collections: { privateMedia: true },
      disableLocalStorage: true,
      config: {
        endpoint: env.S3_ENDPOINT,
        region: env.S3_REGION,
        forcePathStyle: true,
        credentials: {
          accessKeyId: env.S3_ACCESS_KEY_ID,
          secretAccessKey: env.S3_SECRET_ACCESS_KEY,
        },
      },
    }),
  ],
});

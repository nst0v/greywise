import { withPayload } from '@payloadcms/next/withPayload';
import createNextIntlPlugin from 'next-intl/plugin';

import { portalRedirects } from './src/config/redirects';
import { env } from './src/lib/env';

import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  compress: true,
  serverExternalPackages: ['@sentry/node'],
  // scripts/build.mjs runs these sequentially before compilation to bound peak memory.
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  skipTrailingSlashRedirect: true,
  reactStrictMode: true,
  experimental: {
    globalNotFound: true,
    preloadEntriesOnStart: false,
    cpus: 1,
    parallelServerBuildTraces: false,
    webpackMemoryOptimizations: true,
    webpackBuildWorker: true,
  },
  images: {
    localPatterns: [
      { pathname: '/api/media/file/**' },
      { pathname: '/demo-frames/*.webp', search: '' },
      { pathname: '/events/*.webp', search: '' },
      { pathname: '/music/OLAK5uy_*.webp', search: '' },
    ],
    remotePatterns: [
      ...['maxresdefault', 'hqdefault'].map((size) => ({
        protocol: 'https' as const,
        hostname: 'i.ytimg.com',
        port: '',
        pathname: `/vi/*/${size}.jpg`,
        search: '',
      })),
      {
        protocol: 'https',
        hostname: 'i9.ytimg.com',
        port: '',
        pathname: '/s_p/OLAK5uy_*/sddefault.jpg',
      },
    ],
    formats: ['image/avif', 'image/webp'],
  },
  outputFileTracingIncludes: {
    '/manifest.webmanifest': ['./public/fonts/GolosText-OG.ttf', './src/styles/tokens.css'],
    '/offline/[locale]': ['./src/styles/tokens.css'],
    '/[locale]/share/[type]': ['./public/fonts/GolosText-OG.ttf', './src/styles/tokens.css'],
    '/api/shop/[action]': ['./public/fonts/GolosText-OG.ttf'],
    '/[locale]/fans/card/[nickname]': [
      './public/fonts/GolosText-OG.ttf',
      './src/styles/tokens.css',
    ],
    '/[locale]/fans/og/[id]': ['./public/fonts/GolosText-OG.ttf', './src/styles/tokens.css'],
    '/[locale]/og/[collection]/[slug]': [
      './public/fonts/GolosText-OG.ttf',
      './src/styles/tokens.css',
    ],
  },
  webpack(configuration, { webpack, nextRuntime, dev }) {
    if (!dev) {
      // Avoid retaining the serialized Payload graph during bounded production builds.
      configuration.cache = { type: 'memory' };
      configuration.parallelism = 1;
    }
    configuration.plugins.push(
      new webpack.DefinePlugin({
        GREYWIESE_SITE_ORIGIN: JSON.stringify(new URL(env.NEXT_PUBLIC_SITE_URL).origin),
        GREYWIESE_STORAGE_ORIGIN: JSON.stringify(new URL(env.S3_ENDPOINT).origin),
        GREYWIESE_DEVELOPMENT: JSON.stringify(env.NODE_ENV === 'development'),
        GREYWIESE_NODE_RUNTIME: JSON.stringify(nextRuntime === 'nodejs'),
      }),
    );
    return configuration;
  },
  async redirects() {
    return [...portalRedirects];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
          ...(env.NEXT_PUBLIC_SITE_URL.startsWith('https://')
            ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }]
            : []),
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        ],
      },
      {
        source: '/:locale(ru|uk)/fans/cam',
        headers: [
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=()' },
        ],
      },
      ...['/:locale(ru|uk)/auth/:path*', '/:locale(ru|uk)/account'].map((source) => ({
        source,
        headers: [{ key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' }],
      })),
    ];
  },
};
const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');
const config = withPayload(withNextIntl(nextConfig), { devBundleServerPackages: false });
const payloadHeaders = config.headers;
config.headers = async () =>
  ((await payloadHeaders?.()) ?? []).map((rule) =>
    rule.headers.some((header) => header.key === 'Critical-CH')
      ? { ...rule, source: '/admin/:path*' }
      : rule,
  );
export default config;

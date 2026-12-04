import { withPayload } from '@payloadcms/next/withPayload';
import createNextIntlPlugin from 'next-intl/plugin';

import { portalRedirects } from './src/config/redirects';

import type { NextConfig } from 'next';

// Validate server configuration before starting Next or compiling routes.
import './src/lib/env';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  skipTrailingSlashRedirect: true,
  reactStrictMode: true,
  experimental: {
    globalNotFound: true,
    preloadEntriesOnStart: false,
    cpus: 1,
    parallelServerBuildTraces: false,
    webpackMemoryOptimizations: true,
  },
  images: {
    localPatterns: [{ pathname: '/api/media/file/**' }],
    formats: ['image/avif', 'image/webp'],
  },
  outputFileTracingIncludes: {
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
export default withPayload(withNextIntl(nextConfig), { devBundleServerPackages: false });

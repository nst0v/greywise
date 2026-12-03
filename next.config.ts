import { withPayload } from '@payloadcms/next/withPayload';
import createNextIntlPlugin from 'next-intl/plugin';

import {
  legacyBlogHost,
  legacyBlogLocale,
  legacyBlogRedirects,
  portalRedirects,
} from './src/config/redirects';

import type { NextConfig } from 'next';

// Validate server configuration before starting Next or compiling routes.
import './src/lib/env';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  experimental: { globalNotFound: true, preloadEntriesOnStart: false },
  images: {
    localPatterns: [{ pathname: '/api/media/file/**' }],
    formats: ['image/avif', 'image/webp'],
  },
  async redirects() {
    return [
      ...portalRedirects,
      ...legacyBlogRedirects.map(({ source, destination }) => ({
        source,
        destination: `/${legacyBlogLocale}${destination}`,
        has: [{ type: 'host' as const, value: legacyBlogHost }],
        permanent: true,
      })),
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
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

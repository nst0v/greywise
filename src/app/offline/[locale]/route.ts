import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { offlineDocument } from '@/components/features/pwa/offline-document';
import { isLocale } from '@/i18n/config';

export const runtime = 'nodejs';

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return new Response(null, { status: 404 });
  const tokens = await readFile(path.join(process.cwd(), 'src/styles/tokens.css'), 'utf8');
  return new Response(offlineDocument(locale, tokens), {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'content-language': locale,
      'cache-control': 'public, max-age=3600',
      'content-security-policy':
        "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'",
    },
  });
}

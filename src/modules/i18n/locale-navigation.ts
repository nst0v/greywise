import type { Locale } from '@/i18n/config';

export type ScrollRestoration = { path: string; x: number; y: number };

export function parseScrollRestoration(value: unknown): ScrollRestoration | null {
  if (
    value &&
    typeof value === 'object' &&
    'path' in value &&
    typeof value.path === 'string' &&
    'x' in value &&
    typeof value.x === 'number' &&
    Number.isFinite(value.x) &&
    'y' in value &&
    typeof value.y === 'number' &&
    Number.isFinite(value.y)
  ) {
    return { path: value.path, x: value.x, y: value.y };
  }
  return null;
}

export function localeDestination({
  pathname,
  alternates,
  locale,
  search = '',
  hash = '',
}: {
  pathname: string;
  alternates: Partial<Record<Locale, string>>;
  locale: Locale;
  search?: string;
  hash?: string;
}) {
  const alternate = alternates[locale];
  const path = alternate?.startsWith('/') && !alternate.startsWith('//') ? alternate : pathname;
  return { path, href: path + search + hash };
}

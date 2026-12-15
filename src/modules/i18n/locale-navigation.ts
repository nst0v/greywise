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
  currentLocale,
  locale,
  search = '',
  hash = '',
}: {
  pathname: string;
  alternates: Partial<Record<Locale, string>>;
  currentLocale: Locale;
  locale: Locale;
  search?: string;
  hash?: string;
}) {
  const path = translatedPath(pathname, alternates[currentLocale], alternates[locale]);
  return { path, href: path + search + hash };
}

function translatedPath(pathname: string, source?: string, target?: string): string {
  if (!target?.startsWith('/') || target.startsWith('//')) return pathname;
  // The shared template can still hold the first page's links after a client navigation.
  if (source === pathname) return target;

  // Lessons share the course's translated slugs, but have their own route.
  const lesson = /^\/learn\/([^/]+)\/(\d+)$/u.exec(pathname);
  if (lesson && source === `/courses/${lesson[1]}` && /^\/courses\/[^/]+$/u.test(target))
    return `/learn/${target.slice('/courses/'.length)}/${lesson[2]}`;
  return pathname;
}

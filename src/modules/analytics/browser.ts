import { routeIds, routes } from '@/config/routes';

export const analyticsCookie = 'greywiese_analytics';
export const analyticsConsentCookie = 'greywiese_analytics_consent';

export function analyticsPath(path: string): string {
  if (/^\/go\/[^/]+$/u.test(path)) return '/go/[slug]';
  const [, locale, ...parts] = path.split('/');
  if (locale !== 'ru' && locale !== 'uk') return '/[untracked]';
  const pathname = `/${parts.join('/')}`;
  const exact = routeIds.find((id) => routes[id].pattern === pathname);
  for (const id of exact ? [exact] : routeIds) {
    const definition = routes[id];
    const pattern = definition.pattern.replace(/\[\w+\]/gu, '[^/]+');
    if (new RegExp(`^${pattern}/?$`, 'u').test(pathname))
      return `/${locale}${definition.pattern === '/' ? '' : definition.pattern}`;
  }
  return `/${locale}/[untracked]`;
}
export function referrerHost(value?: string | null) {
  if (!value) return '';
  try {
    const parsed = new URL(value);
    return ['https:', 'http:'].includes(parsed.protocol) &&
      !/^\d+(?:\.\d+){3}$/u.test(parsed.hostname) &&
      !parsed.hostname.startsWith('[')
      ? parsed.hostname.slice(0, 253)
      : '';
  } catch {
    return '';
  }
}

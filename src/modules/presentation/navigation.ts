import { isLocale } from '@/i18n/config';
import { isPageHref } from '@/modules/i18n/path';

export const navigationEvent = 'greywiese:navigation';

// Only the geometry is shared with the outgoing page. Never put a slug,
// search term or private return URL into an attribute on the document.
export function pageShape(pathname: string) {
  const [, , section, item, detail] = pathname.split('/');
  switch (section) {
    case undefined:
    case '':
      return 'home';
    case 'journal':
      return !item || item === 'category' || item === 'tag' ? 'archive' : 'article';
    case 'questions':
      return item ? 'article' : 'questions';
    case 'community':
      return item === 't' ? 'article' : 'forum';
    case 'search':
      return 'forum';
    case 'polls':
      return 'poll';
    case 'shop':
      if (item === 'p') return 'product';
      return ['orders', 'cart', 'checkout'].includes(item ?? '') ? 'form' : 'shop';
    case 'fans':
      if (detail) return 'article';
      return item === 'gallery' || item === 'videos' || !item ? 'gallery' : 'rows';
    case 'watch':
      return item ? 'article' : 'video';
    case 'courses':
    case 'music':
    case 'news':
    case 'events':
      return item ? 'article' : 'gallery';
    case 'pricing':
    case 'vip':
      return 'plans';
    case 'account':
      return item === 'notifications' || item === 'courses' ? 'rows' : 'form';
    case 'checkout':
    case 'auth':
    case 'onboarding':
    case 'billing':
      return 'form';
    default:
      return 'article';
  }
}

export type PageShape = ReturnType<typeof pageShape>;

export function navigationShape(current: URL, target: URL) {
  const locale = target.pathname.split('/')[1];
  if (
    target.origin !== current.origin ||
    !locale ||
    !isLocale(locale) ||
    !isPageHref(target.pathname)
  )
    return null;

  if (target.pathname !== current.pathname) return pageShape(target.pathname);
  // Keep the filters, focus and scroll position available while results change.
  return target.searchParams.toString() !== current.searchParams.toString() ? 'update' : null;
}

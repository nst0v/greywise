export function decodePathSegment(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

export function isPageHref(href: string): boolean {
  const pathname = href.split(/[?#]/u, 1)[0] ?? '';
  return (
    pathname.startsWith('/') &&
    !pathname.startsWith('//') &&
    pathname !== '/api' &&
    !pathname.startsWith('/api/') &&
    !/\.(?:xml|ics|pdf|zip)$/iu.test(pathname)
  );
}

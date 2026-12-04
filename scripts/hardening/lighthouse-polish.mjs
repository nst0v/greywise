const pageTypes = ['home', 'post', 'course', 'thread', 'music', 'pricing', 'shop', 'product'];

/** Validate measured public pages before handing their URLs to Lighthouse CI. */
export function polishAuditPaths(value) {
  if (!Array.isArray(value) || value.length !== 16)
    throw new Error(
      'Run pnpm test:polish first: 8 measured page types in each locale are required.',
    );
  const paths = [];
  for (const locale of ['ru', 'uk']) {
    for (const type of pageTypes) {
      const matches = value.filter((row) => row?.locale === locale && row?.type === type);
      const pathname = matches[0]?.pathname;
      if (matches.length !== 1 || typeof pathname !== 'string')
        throw new Error(`Missing or duplicate Lighthouse page: ${locale}/${type}`);
      const parsed = new URL(pathname, 'https://portal.invalid');
      if (
        parsed.origin !== 'https://portal.invalid' ||
        parsed.pathname !== pathname ||
        !(pathname === `/${locale}` || pathname.startsWith(`/${locale}/`)) ||
        /\/(?:api|admin|account|checkout|orders)(?:\/|$)/u.test(pathname)
      )
        throw new Error(`Lighthouse requires an exact public pathname: ${pathname}`);
      paths.push(pathname);
    }
  }
  return paths;
}

import NextLink from 'next/link';

import type { ComponentProps } from 'react';

// Use for already localized paths and query-only links. Long lists should not
// fetch every destination as it enters the viewport.
export function PageLink({ prefetch = false, ...props }: ComponentProps<typeof NextLink>) {
  return <NextLink {...props} prefetch={prefetch} />;
}

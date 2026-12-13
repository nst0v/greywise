import { config } from 'zod/v4/core';

import { navigationEvent } from '@/modules/presentation/navigation';

// Even the caught eval capability probe emits a strict-CSP violation.
config({ jitless: true });

export function onRouterTransitionStart(href: string) {
  window.dispatchEvent(new CustomEvent(navigationEvent, { detail: href }));
}

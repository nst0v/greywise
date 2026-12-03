import { isRouteEnabled } from '@/config/routes';

import type { RouteId } from '@/config/routes';

const destinations: Record<string, RouteId> = {
  music: 'music',
  concerts: 'events',
  merch: 'shop',
  blog: 'journal',
  courses: 'courses',
  fanArt: 'gallery',
  discussions: 'community',
};
export function preferredHomeRoutes(interests: readonly string[]): RouteId[] {
  return [
    ...new Set(
      interests.flatMap((interest) => {
        const route = destinations[interest];
        return route && isRouteEnabled(route) ? [route] : [];
      }),
    ),
  ];
}

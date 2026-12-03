import { afterEach, expect, it, vi } from 'vitest';

import ForumLayout from '@/app/[locale]/(site)/community/layout';
import { features } from '@/config/features';
import { isRouteEnabled } from '@/config/routes';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('notFound');
  },
}));
afterEach(() => {
  Reflect.set(features, 'forum', true);
});

it('guards the forum before its loading boundary and removes forum search from routes', () => {
  Reflect.set(features, 'forum', false);
  expect(() => ForumLayout({ children: null })).toThrow('notFound');
  expect(isRouteEnabled('community')).toBe(false);
  expect(isRouteEnabled('search')).toBe(false);
});
it('keeps enabled forum content in its parent layout', () => {
  expect(ForumLayout({ children: 'content' })).toBe('content');
});

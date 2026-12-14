import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';

import ForumLayout from '@/app/[locale]/(site)/community/layout';
import { ForumShell } from '@/components/features/forum/page';
import { DocumentBoundary } from '@/components/ui/document-boundary';
import { features } from '@/config/features';
import { isRouteEnabled } from '@/config/routes';

const request = vi.hoisted(() => new Headers({ 'x-site-pathname': '/uk/community' }));
vi.mock('@/components/features/forum/page', () => ({ ForumShell: () => null }));
vi.mock('next/headers', () => ({ headers: () => Promise.resolve(request) }));
vi.mock('next-intl/server', () => ({
  getTranslations: () => Promise.resolve((key: string) => key),
}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('notFound');
  },
}));
afterEach(() => {
  request.delete('accept');
  Reflect.set(features, 'forum', true);
});

it('guards the forum before its loading boundary and removes forum search from routes', () => {
  Reflect.set(features, 'forum', false);
  expect(() => ForumLayout({ children: null })).toThrow('notFound');
  expect(isRouteEnabled('community')).toBe(false);
  expect(isRouteEnabled('search')).toBe(false);
});
it('keeps enabled forum content in its parent layout without a second client fallback', async () => {
  request.set('accept', 'text/x-component');
  const children = <section />;
  expect(ForumLayout({ children })).toEqual(
    <DocumentBoundary>
      <ForumShell>{children}</ForumShell>
    </DocumentBoundary>,
  );
  expect(await DocumentBoundary({ children })).toBe(children);
});

it('streams the forum skeleton when a direct document request is still waiting', async () => {
  request.set('accept', 'text/html');
  const Waiting = () => Promise.resolve(null);
  const html = renderToStaticMarkup(await DocumentBoundary({ children: <Waiting /> }));
  expect(html).toContain('aria-busy="true"');
  expect(html).toContain('role="status">loading.label');
  expect(html).toContain('data-skeleton="forum"');
});

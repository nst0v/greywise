import { Children, isValidElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  user: null as { id: number; roles: string[]; mutedUntil?: string } | null,
}));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ cookie: 'payload-token=fixture' }),
}));
vi.mock('next-intl/server', () => ({ getLocale: async () => 'ru' }));
vi.mock('@/i18n/messages', () => ({ loadNamespace: async () => ({}) }));
vi.mock('@/modules/public-content/service', () => ({
  contentViewer: async () => ({ user: mocks.user }),
}));

import SiteLayout from '@/app/[locale]/(site)/layout';
import { PresentationRuntime } from '@/components/features/presentation/PresentationRuntime';

import type { ReactNode } from 'react';

function firstPostCapability(node: ReactNode): boolean | undefined {
  let result: boolean | undefined;
  Children.forEach(node, (child) => {
    if (!isValidElement<{ children?: ReactNode; canOfferFirstPost?: boolean }>(child)) return;
    if (child.type === PresentationRuntime) result = child.props.canOfferFirstPost;
    else result ??= firstPostCapability(child.props.children);
  });
  return result;
}

describe('first-post presentation capability', () => {
  it('lets guests reach sign-in and active members reach their composer', async () => {
    mocks.user = null;
    expect(firstPostCapability(await SiteLayout({ children: null }))).toBe(true);
    mocks.user = { id: 8, roles: ['fan'] };
    expect(firstPostCapability(await SiteLayout({ children: null }))).toBe(true);
  });

  it('hides the suggestion during a current mute without marking it dismissed', async () => {
    mocks.user = { id: 8, roles: ['fan'], mutedUntil: new Date(Date.now() + 60_000).toISOString() };
    expect(firstPostCapability(await SiteLayout({ children: null }))).toBe(false);
    mocks.user = { ...mocks.user, mutedUntil: new Date(Date.now() - 1).toISOString() };
    expect(firstPostCapability(await SiteLayout({ children: null }))).toBe(true);
  });
});

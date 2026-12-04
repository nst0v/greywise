import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

import { describe, expect, it, vi } from 'vitest';

import { offlineDocument } from '@/components/features/pwa/offline-document';

import { portalManifest } from './manifest';

async function worker() {
  const listeners = new Map<string, (event: unknown) => void>();
  const addAll = vi.fn(async () => undefined);
  const match = vi.fn(async () => new Response('offline'));
  const fetchRequest = vi.fn(async () => new Response('private profile'));
  const context = {
    URL,
    Response,
    fetch: fetchRequest,
    caches: {
      open: vi.fn(async () => ({ addAll })),
      match,
      keys: vi.fn(async () => ['greywiese-offline-v0', 'unrelated-app-cache']),
      delete: vi.fn(async () => true),
    },
    self: {
      location: { origin: 'https://portal.invalid' },
      addEventListener: (name: string, handler: (event: unknown) => void) =>
        listeners.set(name, handler),
      skipWaiting: vi.fn(),
      clients: { claim: vi.fn(async () => undefined) },
    },
  };
  vm.runInNewContext(await readFile('public/sw.js', 'utf8'), context);
  return { listeners, addAll, match, fetchRequest, context };
}

describe('public installation details', () => {
  it.each(['ru', 'uk'] as const)(
    'starts the installed app in %s with maskable and ordinary icons',
    (locale) => {
      const manifest = portalManifest(locale, { paper: 'paper', ink: 'ink' });
      expect(manifest).toMatchObject({
        id: '/',
        lang: locale,
        start_url: `/${locale}`,
        display: 'standalone',
      });
      expect(manifest.icons).toHaveLength(3);
      expect(
        manifest.icons?.some((icon) => icon.purpose === 'maskable' && icon.sizes === '512x512'),
      ).toBe(true);
      const html = offlineDocument(locale, ':root{}');
      expect(html).toContain(`<html lang="${locale}">`);
      expect(html).toContain(`href="/${locale}"`);
      expect(html).not.toContain('undefined');
      if (locale === 'uk') expect(html).not.toMatch(/[ыэъё]/iu);
    },
  );

  it('only precaches bilingual public offline documents', async () => {
    const { listeners, addAll } = await worker();
    let completion: Promise<unknown> | undefined;
    listeners.get('install')?.({
      waitUntil: (promise: Promise<unknown>) => {
        completion = promise;
      },
    });
    await completion;
    expect(addAll).toHaveBeenCalledWith(['/offline/ru', '/offline/uk']);
  });

  it('leaves API, POST, assets and other origins outside its fetch handler', async () => {
    const { listeners, fetchRequest } = await worker();
    const respondWith = vi.fn();
    for (const request of [
      { url: 'https://portal.invalid/api/account/export', mode: 'navigate', method: 'GET' },
      { url: 'https://portal.invalid/uk', mode: 'navigate', method: 'POST' },
      { url: 'https://portal.invalid/uk/private.mp3', mode: 'cors', method: 'GET' },
      { url: 'https://other.invalid/uk', mode: 'navigate', method: 'GET' },
    ])
      listeners.get('fetch')?.({ request, respondWith });
    expect(respondWith).not.toHaveBeenCalled();
    expect(fetchRequest).not.toHaveBeenCalled();
  });

  it('does not store a successful private navigation and uses the matching language only when offline', async () => {
    const { listeners, match, fetchRequest } = await worker();
    const request = {
      url: 'https://portal.invalid/uk/account?token=private',
      mode: 'navigate',
      method: 'GET',
    };
    let result: Promise<Response> | undefined;
    const event = {
      request,
      respondWith: (response: Promise<Response>) => {
        result = response;
      },
    };
    listeners.get('fetch')?.(event);
    expect(await (await result)?.text()).toBe('private profile');
    expect(match).not.toHaveBeenCalled();
    fetchRequest.mockRejectedValueOnce(new Error('offline'));
    listeners.get('fetch')?.(event);
    expect(await (await result)?.text()).toBe('offline');
    expect(match).toHaveBeenCalledWith('/offline/uk');
  });

  it('only removes obsolete caches belonging to this app', async () => {
    const { listeners, context } = await worker();
    let completion: Promise<unknown> | undefined;
    listeners.get('activate')?.({
      waitUntil: (promise: Promise<unknown>) => {
        completion = promise;
      },
    });
    await completion;
    expect(context.caches.delete).toHaveBeenCalledExactlyOnceWith('greywiese-offline-v0');
    expect(context.self.clients.claim).toHaveBeenCalledOnce();
  });
});

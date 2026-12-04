import { IncomingMessage } from 'node:http';
import { Socket } from 'node:net';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchMigrationBytes } from './network';

import type { RequestOptions } from 'node:https';

const mocks = vi.hoisted(() => ({ lookup: vi.fn(), request: vi.fn() }));
vi.mock('node:dns/promises', () => ({ lookup: mocks.lookup }));
vi.mock('node:https', () => ({ request: mocks.request }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.lookup.mockResolvedValue([{ address: '8.8.8.8', family: 4 }]);
  mocks.request.mockImplementation(
    (_url: URL, _options: RequestOptions, receive: (response: IncomingMessage) => void) => ({
      setTimeout: vi.fn(),
      on: vi.fn(),
      end: () => {
        const response = new IncomingMessage(new Socket());
        response.statusCode = 200;
        receive(response);
        response.emit('data', Buffer.from('public bytes'));
        response.emit('end');
      },
    }),
  );
});

describe('migration HTTPS DNS pinning', () => {
  it.each([
    { address: '8.8.8.8', family: 4 },
    { address: '2606:4700:4700::1111', family: 6 },
  ])('pins address and family for Node auto-family lookup: $family', async (address) => {
    mocks.lookup.mockResolvedValueOnce([address]);
    await expect(
      fetchMigrationBytes('https://public.invalid/image', ['public.invalid']),
    ).resolves.toEqual(Buffer.from('public bytes'));
    const options = mocks.request.mock.calls[0]?.[1] as RequestOptions;
    // A pinned family prevents Node22 from requesting an array from this single-address lookup.
    expect(options.family).toBe(address.family);
    const callback = vi.fn();
    if (typeof options.lookup !== 'function') throw new Error('Missing pinned lookup');
    options.lookup('public.invalid', {}, callback);
    expect(callback).toHaveBeenCalledWith(null, address.address, address.family);
  });
  it('refuses a mixed public/private DNS answer before opening HTTPS', async () => {
    mocks.lookup.mockResolvedValueOnce([
      { address: '8.8.8.8', family: 4 },
      { address: '127.0.0.1', family: 4 },
    ]);
    await expect(
      fetchMigrationBytes('https://public.invalid/image', ['public.invalid']),
    ).rejects.toThrow('Private or reserved');
    expect(mocks.request).not.toHaveBeenCalled();
  });
});

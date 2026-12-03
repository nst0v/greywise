import { afterEach, describe, expect, it, vi } from 'vitest';

import { uploadFanFile } from './client';

afterEach(() => vi.unstubAllGlobals());
describe('resumable browser upload', () => {
  it('resumes authoritative completed parts after a broken connection without resending the first part', async () => {
    const stored = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    });
    const requests: string[] = [];
    const fetcher = vi.fn(async (url: string, options?: RequestInit) => {
      const body = options?.body
        ? (JSON.parse(String(options.body)) as Record<string, unknown>)
        : {};
      if (url.endsWith('initiate'))
        return Response.json({ sessionId: 42, partSize: 3, uploadedParts: [] });
      if (url.endsWith('resume'))
        return Response.json({
          sessionId: 42,
          partSize: 3,
          uploadedParts: [{ partNumber: 1, etag: 'part1' }],
        });
      if (url.endsWith('part'))
        return Response.json({ url: `https://storage.invalid/part${String(body.partNumber)}` });
      return Response.json({ sessionId: 42 });
    });
    vi.stubGlobal('fetch', fetcher);
    let fail = true;
    class Xhr {
      upload = { onprogress: (_event: { loaded: number }) => undefined };
      status = 200;
      url = '';
      onload = () => undefined;
      onerror = () => undefined;
      onabort = () => undefined;
      open(_method: string, url: string) {
        this.url = url;
      }
      getResponseHeader() {
        return this.url.endsWith('part1') ? 'part1' : 'part2';
      }
      send(blob: Blob) {
        requests.push(this.url);
        queueMicrotask(() => {
          if (this.url.endsWith('part2') && fail) {
            fail = false;
            this.onerror();
          } else {
            this.upload.onprogress({ loaded: blob.size });
            this.onload();
          }
        });
      }
      abort() {
        this.onabort();
      }
    }
    vi.stubGlobal('XMLHttpRequest', Xhr);
    const file = new File(['abcdef'], 'sample.webm', { type: 'video/webm', lastModified: 1 });
    await expect(uploadFanFile(file, new AbortController().signal, vi.fn())).rejects.toThrow(
      'connection',
    );
    expect(stored.size).toBe(1);
    expect(await uploadFanFile(file, new AbortController().signal, vi.fn())).toBe(42);
    expect(requests).toEqual([
      'https://storage.invalid/part1',
      'https://storage.invalid/part2',
      'https://storage.invalid/part2',
    ]);
    expect(stored.size).toBe(0);
    const complete = fetcher.mock.calls.find(([url]) => url.endsWith('complete'));
    expect(JSON.parse(String(complete?.[1]?.body))).toEqual({
      sessionId: 42,
      parts: [
        { partNumber: 1, etag: 'part1' },
        { partNumber: 2, etag: 'part2' },
      ],
    });
  });
});

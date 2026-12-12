import { afterEach, describe, expect, it, vi } from 'vitest';

import { sharePost } from './post-client';

const url = 'https://example.invalid/ru/journal/photo';
const title = 'Один кадр на каждый день';

afterEach(() => vi.unstubAllGlobals());

describe('sharing an entry', () => {
  it('passes the URL and title to the system sheet', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();
    vi.stubGlobal('navigator', { share, clipboard: { writeText } });
    await sharePost(title, url);
    expect(share).toHaveBeenCalledWith({ title, url });
    expect(writeText).not.toHaveBeenCalled();
  });
  it('leaves the clipboard untouched on cancellation', async () => {
    const writeText = vi.fn();
    vi.stubGlobal('navigator', {
      share: vi.fn().mockRejectedValue(new DOMException('Cancel', 'AbortError')),
      clipboard: { writeText },
    });
    expect(await sharePost(title, url)).toBe('idle');
    expect(writeText).not.toHaveBeenCalled();
  });
  it('falls back to copying when sharing is blocked', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {
      share: vi.fn().mockRejectedValue(new Error('Blocked')),
      clipboard: { writeText },
    });
    expect(await sharePost(title, url)).toBe('copied');
    expect(writeText).toHaveBeenCalledWith(url);
  });
  it('offers a selectable link with neither browser API', async () => {
    vi.stubGlobal('navigator', {});
    expect(await sharePost(title, url)).toBe('manual');
  });
});

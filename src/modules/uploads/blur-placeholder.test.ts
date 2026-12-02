import { describe, expect, it } from 'vitest';

import { blurhashPlaceholder } from './blur-placeholder';

describe('blurhash image placeholders', () => {
  it('decodes an image into a small self-contained placeholder without browser APIs', () => {
    const placeholder = blurhashPlaceholder('LEHV6nWB2yk8pyo0adR*.7kCMdnj');
    expect(placeholder).toMatch(/^data:image\/svg\+xml;charset=utf-8,/u);
    const svg = decodeURIComponent(placeholder?.split(',')[1] ?? '');
    expect(svg.match(/<rect /gu)).toHaveLength(64);
    expect(svg).toContain('fill="rgb(');
    expect(svg).not.toContain('undefined');
  });

  it.each([undefined, '', '?', 'not-a-blurhash', '<svg onload="alert(1)">'])(
    'falls back for an invalid hash: %s',
    (hash) => {
      expect(blurhashPlaceholder(hash)).toBeUndefined();
    },
  );
});

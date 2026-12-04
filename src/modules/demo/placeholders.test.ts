import { describe, expect, it } from 'vitest';

import { isExampleFanKey, isExampleImage } from './placeholders';

const batch = '12345678-1234-1234-1234-123456789abc';

describe('example-only image replacement', () => {
  it('accepts marked reserved demo images and exact legacy factory files', () => {
    expect(isExampleImage({ demo: true, filename: `demo-${batch}-art-1.webp` })).toBe(true);
    expect(isExampleImage({ filename: 'demo-media-uk-1.png', width: 24, height: 24 })).toBe(true);
    expect(isExampleFanKey(`fans/processed/demo-${batch}/4/paper.webp`)).toBe(true);
    expect(isExampleFanKey(`fans/processed/demo-${batch}/4/motion.mp4`)).toBe(true);
  });
  it('preserves ordinary uploads and rejects ambiguous or unsafe paths', () => {
    expect(isExampleImage({ filename: `demo-${batch}-art-1.webp` })).toBe(false);
    expect(isExampleImage({ demo: true, filename: 'artist.webp' })).toBe(false);
    expect(isExampleImage({ filename: 'my-demo-media-ru-1.png' })).toBe(false);
    expect(isExampleFanKey('fans/processed/user-1/paper.webp')).toBe(false);
    expect(isExampleFanKey(`fans/processed/demo-${batch}/../paper.webp`)).toBe(false);
  });
});

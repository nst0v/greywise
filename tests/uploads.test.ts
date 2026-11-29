import { describe, expect, it } from 'vitest';

import { isValidImageUpload, maxUploadBytes } from '../src/modules/uploads/validation';

describe('upload boundary validation', () => {
  it.each([
    ['image/jpeg', new Uint8Array([255, 216, 255, 224])],
    ['image/png', new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])],
    ['image/webp', new TextEncoder().encode('RIFFxxxxWEBP')],
  ])('accepts matching %s signatures', (mimetype, data) => {
    expect(isValidImageUpload({ mimetype, data, size: data.length })).toBe(true);
  });

  it('rejects SVG, mismatched MIME, truncated images and inconsistent sizes', () => {
    const data = new TextEncoder().encode('<svg onload="malicious()"/>');
    expect(isValidImageUpload({ mimetype: 'image/svg+xml', data, size: data.length })).toBe(false);
    expect(isValidImageUpload({ mimetype: 'image/jpeg', data, size: data.length })).toBe(false);
    expect(isValidImageUpload({ mimetype: 'image/png', data: data.slice(0, 2), size: 2 })).toBe(
      false,
    );
    expect(
      isValidImageUpload({
        mimetype: 'image/webp',
        data: new TextEncoder().encode('RIFFxxxxNOPE'),
        size: 12,
      }),
    ).toBe(false);
    expect(
      isValidImageUpload({
        mimetype: 'image/jpeg',
        data: new Uint8Array([255, 216, 255]),
        size: 2,
      }),
    ).toBe(false);
  });

  it('rejects empty and oversized files before image processing', () => {
    expect(isValidImageUpload({ mimetype: 'image/jpeg', data: new Uint8Array(), size: 0 })).toBe(
      false,
    );
    expect(
      isValidImageUpload({
        mimetype: 'image/jpeg',
        data: new Uint8Array(),
        size: maxUploadBytes + 1,
      }),
    ).toBe(false);
    expect(isValidImageUpload(null)).toBe(false);
  });
});

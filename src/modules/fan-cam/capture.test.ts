import { describe, expect, it } from 'vitest';

import { cameraFailure, recordingMimeType, recordingSeconds, validTrim } from './capture';

describe('Fan Cam capture', () => {
  it('prefers Safari MP4 and falls back to Android WebM without guessing a codec', () => {
    expect(recordingMimeType((type) => type === 'video/mp4')).toBe('video/mp4');
    expect(recordingMimeType((type) => type === 'video/webm;codecs=vp8,opus')).toBe(
      'video/webm;codecs=vp8,opus',
    );
    expect(recordingMimeType(() => false)).toBeUndefined();
  });

  it('distinguishes permissions from absent and occupied hardware', () => {
    expect(cameraFailure(new DOMException('Denied', 'NotAllowedError'))).toBe('denied');
    expect(cameraFailure(new DOMException('No device', 'NotFoundError'))).toBe('missing');
    expect(cameraFailure(new DOMException('In use', 'NotReadableError'))).toBe('busy');
    expect(cameraFailure(new Error('Other'))).toBe('failed');
  });

  it('caps the clock and rejects invalid trim boundaries', () => {
    expect(recordingSeconds(1000, 100000)).toBe(30);
    expect(recordingSeconds(1000, 0)).toBe(0);
    expect(validTrim(0, 30, 30)).toBe(true);
    expect(validTrim(10, 40, 60)).toBe(true);
    expect(validTrim(0, 31, 31)).toBe(false);
    expect(validTrim(5, 5, 30)).toBe(false);
    expect(validTrim(-1, 10, 30)).toBe(false);
    expect(validTrim(0, 31, 30)).toBe(false);
    expect(validTrim(NaN, 30, 30)).toBe(false);
  });
});

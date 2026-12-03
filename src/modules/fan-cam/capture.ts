export const recordingLimitSeconds = 30;

// MP4 comes first because Safari cannot record WebM on older supported iPhones.
export function recordingMimeType(supported: (mime: string) => boolean): string | undefined {
  return [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ].find(supported);
}

export type CameraFailure = 'denied' | 'missing' | 'busy' | 'unsupported' | 'failed';

export function cameraFailure(error: unknown): CameraFailure {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError')
    return 'denied';
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') return 'missing';
  if (name === 'NotReadableError' || name === 'TrackStartError') return 'busy';
  return 'failed';
}

export function recordingSeconds(startedAt: number, now: number): number {
  return Math.min(recordingLimitSeconds, Math.max(0, (now - startedAt) / 1000));
}

export function validTrim(start: number, end: number, duration: number): boolean {
  return (
    Number.isFinite(start) &&
    Number.isFinite(end) &&
    Number.isFinite(duration) &&
    start >= 0 &&
    end <= duration &&
    end > start &&
    end - start <= recordingLimitSeconds
  );
}

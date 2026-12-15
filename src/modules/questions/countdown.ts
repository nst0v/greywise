export function questionCountdown(next: string, now: number) {
  const seconds = Math.max(0, Math.ceil((Date.parse(next) - now) / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((value) => String(value).padStart(2, '0'))
    .join(':');
}

export function quotaRefreshDelay(next: string | null | undefined, now: number) {
  if (!next) return false;
  const wait = Date.parse(next) - now;
  // A stale response or a clock ahead of the server must not trigger a retry loop.
  return wait > 0 ? wait + 250 : 5000;
}

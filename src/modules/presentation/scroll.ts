// A new tick carries the unfinished distance only in the same direction.
export function wheelTarget(current: number, previous: number, delta: number, limit: number) {
  const start = (previous - current) * delta > 0 ? previous : current;
  return Math.max(0, Math.min(start + delta, limit));
}

// Cover 95% of a tick in 120 ms, independently of the display refresh rate.
export function scrollStep(position: number, target: number, elapsedMs: number) {
  const remaining = (target - position) * Math.exp(-Math.max(0, elapsedMs) / 40);
  return Math.abs(remaining) < 1 ? target : target - remaining;
}

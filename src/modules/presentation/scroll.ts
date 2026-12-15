// A new tick carries the unfinished distance only in the same direction.
export function wheelTarget(current: number, previous: number, delta: number, limit: number) {
  const start = (previous - current) * delta > 0 ? previous : current;
  return Math.max(0, Math.min(start + delta, limit));
}

export type ScrollMotion = { position: number; velocity: number };

// Exact critically damped response. Each tick moves the target without a jump
// in velocity. On reversal, discard momentum in the old direction immediately.
const responseMs = 60;

export function scrollStep(motion: ScrollMotion, target: number, elapsedMs: number): ScrollMotion {
  const distance = target - motion.position;
  const velocity = distance * motion.velocity > 0 ? motion.velocity : 0;
  const time = Math.max(0, elapsedMs) / responseMs;
  const decay = Math.exp(-time);
  const change = (distance - velocity * responseMs) * time;
  const remaining = (distance + change) * decay;
  if (Math.abs(remaining) < 0.5 || remaining * distance <= 0) {
    return { position: target, velocity: 0 };
  }
  return {
    position: target - remaining,
    velocity: (velocity + change / responseMs) * decay,
  };
}

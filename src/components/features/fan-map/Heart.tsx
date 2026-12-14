import type { PinColor } from '@/modules/fan-map/schema';

export function Heart({ color }: { color: PinColor }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill={`var(--color-pin-${color})`}>
      <path d="M12 22C10.7 22 2 14.3 2 8.55C2 5 4.3 2.6 7.5 2.6C9.55 2.6 11.1 3.65 12 5.4C13 3.65 14.45 2.6 16.5 2.6C19.7 2.6 22 5 22 8.55C22 14.3 13.3 22 12 22Z" />
    </svg>
  );
}

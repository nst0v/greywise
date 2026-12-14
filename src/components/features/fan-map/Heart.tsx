import type { PinColor } from '@/modules/fan-map/schema';

export function Heart({ color }: { color: PinColor }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill={`var(--color-pin-${color})`}>
      <path d="M12 21.3C10 20 1.6 14.2 1.6 8.1A5.6 5.6 0 0 1 12 5.2 5.6 5.6 0 0 1 22.4 8.1C22.4 14.2 14 20 12 21.3Z" />
    </svg>
  );
}

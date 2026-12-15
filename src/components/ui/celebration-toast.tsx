'use client';

import { X } from 'lucide-react';
import { useEffect, useState } from 'react';

import styles from './celebration-toast.module.css';

import type { CSSProperties, ReactNode } from 'react';

// Stable trajectories keep an in-flight burst unchanged through renders.
const ribbons = Array.from(
  { length: 36 },
  (_, i) =>
    ({
      '--x': (((i * 13) % 37) - 18) * 0.96 + 'rem',
      '--peak': -(5 + ((i * 17) % 29) / 3) + 'rem',
      '--turn': (i % 2 ? -1 : 1) * (240 + (i % 7) * 56) + 'deg',
      '--delay': 60 + ((i * 47) % 210) + 'ms',
      '--flight': 1120 + ((i * 79) % 360) + 'ms',
    }) as CSSProperties,
);

type Props = {
  art: ReactNode;
  title: string;
  caption?: string;
  children?: ReactNode;
  closeLabel: string;
  onDismiss: () => void;
  paused?: boolean;
  keepOpen?: boolean;
  duration: number;
  'data-testid'?: string;
};

export function CelebrationToast({
  art,
  title,
  caption,
  children,
  closeLabel,
  onDismiss,
  paused = false,
  keepOpen = false,
  duration,
  'data-testid': testId,
}: Props) {
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    if (paused || hover || focus || keepOpen) return;
    const timeout = window.setTimeout(onDismiss, duration);
    return () => window.clearTimeout(timeout);
  }, [duration, focus, hover, keepOpen, onDismiss, paused]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-testid={testId}
      className={styles.toast}
      data-compact={!caption || undefined}
      data-paused={paused}
      onPointerEnter={(event) => setHover(event.pointerType === 'mouse')}
      onPointerLeave={() => setHover(false)}
      onFocusCapture={() => setFocus(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocus(false);
      }}
      onKeyDownCapture={(event) => {
        if (event.key === 'Escape') onDismiss();
      }}
    >
      <div aria-hidden className={styles.confetti} data-confetti="">
        {ribbons.map((style, index) => (
          <i key={index} style={style} />
        ))}
      </div>
      {art}
      <div className={styles.content}>
        {caption && <p>{caption}</p>}
        <strong>{title}</strong>
        {children}
      </div>
      <button type="button" className={styles.close} aria-label={closeLabel} onClick={onDismiss}>
        <X aria-hidden size={19} />
      </button>
    </div>
  );
}

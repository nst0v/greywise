'use client';

import { ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import styles from './panels.module.css';

import type { ReactNode } from 'react';

type Props = { label: string; icon: ReactNode; children: ReactNode; anchor?: string };

export function FeedPanel({ label, icon, children, anchor }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const control = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!anchor) return;
    function followAnchor() {
      if (window.location.hash === '#' + anchor && control.current?.offsetWidth) {
        setOpen(true);
        control.current.scrollIntoView({ block: 'start' });
      }
    }
    followAnchor();
    window.addEventListener('hashchange', followAnchor);
    return () => window.removeEventListener('hashchange', followAnchor);
  }, [anchor]);

  return (
    <div className={styles.panel}>
      <button
        ref={control}
        className={styles.toggle}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        {icon}
        {label}
        <ChevronDown size={18} aria-hidden />
      </button>
      <div id={id} className={styles.content}>
        {children}
      </div>
    </div>
  );
}

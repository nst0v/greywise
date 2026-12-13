'use client';

import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

export function HeaderDisclosure({
  label,
  className,
  indicator,
  icon,
  onOpen,
  children,
}: {
  label: string;
  className: string | undefined;
  indicator?: boolean;
  icon?: ReactNode;
  onOpen?: () => void;
  children: ReactNode;
}) {
  const details = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const element = details.current;
    if (!element) return;
    const dismissOutside = (event: Event) => {
      if (element.open && event.target instanceof Node && !element.contains(event.target)) {
        element.open = false;
      }
    };
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !element.open) return;
      event.preventDefault();
      element.open = false;
      element.querySelector('summary')?.focus();
    };
    const stopListening = () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
    };
    const sync = () => {
      if (element.open) {
        onOpen?.();
        document.addEventListener('pointerdown', dismissOutside);
        document.addEventListener('focusin', dismissOutside);
      } else {
        stopListening();
      }
    };
    // The native disclosure can already be open when the header hydrates.
    sync();
    element.addEventListener('keydown', dismissOnEscape);
    element.addEventListener('toggle', sync);
    return () => {
      element.removeEventListener('keydown', dismissOnEscape);
      element.removeEventListener('toggle', sync);
      stopListening();
    };
  }, [onOpen]);

  return (
    <details className={className} ref={details}>
      <summary title={icon ? label : undefined}>
        {icon}
        <span className={icon ? 'sr-only' : 'hover-underline'}>{label}</span>
        {indicator && <ChevronDown size={14} strokeWidth={1.75} aria-hidden />}
      </summary>
      {children}
    </details>
  );
}

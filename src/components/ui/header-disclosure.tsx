'use client';

import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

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
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const element = details.current;
    if (!open || !element) return;
    const dismissOutside = (event: Event) => {
      if (event.target instanceof Node && !element.contains(event.target)) {
        element.open = false;
      }
    };
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      element.open = false;
      element.querySelector('summary')?.focus();
    };
    element.addEventListener('keydown', dismissOnEscape);
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    return () => {
      element.removeEventListener('keydown', dismissOnEscape);
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
    };
  }, [open]);

  return (
    <details
      className={className}
      ref={details}
      onToggle={(event) => {
        setOpen(event.currentTarget.open);
        if (event.currentTarget.open) onOpen?.();
      }}
    >
      <summary title={icon ? label : undefined}>
        {icon}
        <span className={icon ? 'sr-only' : 'hover-underline'}>{label}</span>
        {indicator && <ChevronDown size={14} strokeWidth={1.75} aria-hidden />}
      </summary>
      {children}
    </details>
  );
}

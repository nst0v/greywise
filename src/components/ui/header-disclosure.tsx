'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

export function HeaderDisclosure({
  label,
  className,
  onOpen,
  children,
}: {
  label: string;
  className: string | undefined;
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
      <summary>{label}</summary>
      {children}
    </details>
  );
}

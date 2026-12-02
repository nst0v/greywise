'use client';

import { useId, useState } from 'react';

import type { ReactNode } from 'react';

type PreviewSurface = 'paper' | 'peach' | 'olive' | 'ink';

export function SurfacePreview({
  labels,
  label,
  children,
}: {
  labels: readonly { value: PreviewSurface; label: string }[];
  label: string;
  children: ReactNode;
}) {
  const name = useId();
  const [surface, setSurface] = useState<PreviewSurface>(labels[0]?.value ?? 'paper');
  return (
    <div className={`design-surface-preview surface-${surface}`} data-preview-surface={surface}>
      <fieldset className="design-surface-picker">
        <legend>{label}</legend>
        <div className="design-surface-picker__choices">
          {labels.map((choice) => (
            <label key={choice.value} className="design-surface-choice">
              <input
                type="radio"
                name={name}
                value={choice.value}
                checked={surface === choice.value}
                onChange={() => setSurface(choice.value)}
              />
              <span>{choice.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {children}
    </div>
  );
}

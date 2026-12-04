'use client';

import { Check } from 'lucide-react';
import { Checkbox as RadixCheckbox } from 'radix-ui';
import { useId } from 'react';

import type { ComponentProps } from 'react';

export function Checkbox({
  label,
  id,
  ...props
}: Omit<ComponentProps<typeof RadixCheckbox.Root>, 'children'> & { label: string }) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <div className="brand-toggle">
      <RadixCheckbox.Root {...props} id={fieldId} className="brand-checkbox">
        <RadixCheckbox.Indicator>
          <Check strokeWidth={1.5} aria-hidden="true" />
        </RadixCheckbox.Indicator>
      </RadixCheckbox.Root>
      <label htmlFor={fieldId}>{label}</label>
    </div>
  );
}

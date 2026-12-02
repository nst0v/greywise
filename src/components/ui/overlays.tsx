'use client';

import { Check, ChevronDown, X } from 'lucide-react';
import {
  Checkbox as RadixCheckbox,
  Dialog as RadixDialog,
  Select as RadixSelect,
  Slot,
  Switch as RadixSwitch,
  Tabs as RadixTabs,
  Toast as RadixToast,
  Tooltip as RadixTooltip,
} from 'radix-ui';
import { useId, useState } from 'react';

import type { ComponentProps, ReactElement, ReactNode } from 'react';

const toastSwipe = 'right';
const selectPosition = 'popper';

export function Tooltip({ label, children }: { label: string; children: ReactElement }) {
  return (
    <RadixTooltip.Provider delayDuration={240}>
      <RadixTooltip.Root>
        <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
        <RadixTooltip.Portal>
          <RadixTooltip.Content className="brand-tooltip" sideOffset={8}>
            {label}
            <RadixTooltip.Arrow className="brand-tooltip__arrow" />
          </RadixTooltip.Content>
        </RadixTooltip.Portal>
      </RadixTooltip.Root>
    </RadixTooltip.Provider>
  );
}

type DialogProps = {
  trigger: ReactElement;
  title: string;
  description?: string;
  closeLabel: string;
  children: ReactNode;
};

function Modal({
  trigger,
  title,
  description,
  closeLabel,
  children,
  sheet = false,
}: DialogProps & { sheet?: boolean }) {
  return (
    <RadixDialog.Root>
      <RadixDialog.Trigger asChild>{trigger}</RadixDialog.Trigger>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="brand-overlay" />
        <RadixDialog.Content className={`brand-dialog ${sheet ? 'brand-dialog--sheet' : ''}`}>
          <RadixDialog.Title className="brand-dialog__title">{title}</RadixDialog.Title>
          {description ? (
            <RadixDialog.Description>{description}</RadixDialog.Description>
          ) : (
            <RadixDialog.Description className="sr-only">{title}</RadixDialog.Description>
          )}
          {children}
          <RadixDialog.Close className="icon-button brand-dialog__close" aria-label={closeLabel}>
            <X strokeWidth={1.5} aria-hidden="true" />
          </RadixDialog.Close>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

export function Dialog(props: DialogProps) {
  return <Modal {...props} />;
}
export function Sheet(props: DialogProps) {
  return <Modal {...props} sheet />;
}

export function Toast({
  trigger,
  title,
  description,
  closeLabel,
}: {
  trigger: ReactElement;
  title: string;
  description: string;
  closeLabel: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <RadixToast.Provider swipeDirection={toastSwipe}>
      <Slot.Root onClick={() => setOpen(true)}>{trigger}</Slot.Root>
      <RadixToast.Root className="brand-toast" open={open} onOpenChange={setOpen} duration={5000}>
        <RadixToast.Title>{title}</RadixToast.Title>
        <RadixToast.Description>{description}</RadixToast.Description>
        <RadixToast.Close className="icon-button" aria-label={closeLabel}>
          <X strokeWidth={1.5} aria-hidden="true" />
        </RadixToast.Close>
      </RadixToast.Root>
      <RadixToast.Viewport className="brand-toast-viewport" label={title} />
    </RadixToast.Provider>
  );
}

export function Tabs({
  label,
  items,
  defaultValue,
}: {
  label: string;
  items: readonly { value: string; label: string; content: ReactNode }[];
  defaultValue?: string;
}) {
  return (
    <RadixTabs.Root className="brand-tabs" defaultValue={defaultValue ?? items[0]?.value}>
      <RadixTabs.List className="brand-tabs__list" aria-label={label}>
        {items.map((item) => (
          <RadixTabs.Trigger className="brand-tabs__trigger" key={item.value} value={item.value}>
            {item.label}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {items.map((item) => (
        <RadixTabs.Content className="brand-tabs__content" key={item.value} value={item.value}>
          {item.content}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}

type Field = { label: string; hint?: string; error?: string };

export function Input({ label, hint, error, id, ...props }: Field & ComponentProps<'input'>) {
  const generated = useId();
  const fieldId = id ?? generated;
  const descriptionId = `${fieldId}-description`;
  const describedBy =
    [props['aria-describedby'], error || hint ? descriptionId : undefined]
      .filter(Boolean)
      .join(' ') || undefined;
  return (
    <div className="brand-field">
      <label htmlFor={fieldId}>{label}</label>
      <input
        {...props}
        id={fieldId}
        className={`brand-input ${props.className ?? ''}`}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
      />
      {(error || hint) && (
        <span id={descriptionId} className="brand-field__hint">
          {error ?? hint}
        </span>
      )}
    </div>
  );
}

export function Textarea({ label, hint, error, id, ...props }: Field & ComponentProps<'textarea'>) {
  const generated = useId();
  const fieldId = id ?? generated;
  const descriptionId = `${fieldId}-description`;
  const describedBy =
    [props['aria-describedby'], error || hint ? descriptionId : undefined]
      .filter(Boolean)
      .join(' ') || undefined;
  return (
    <div className="brand-field">
      <label htmlFor={fieldId}>{label}</label>
      <textarea
        {...props}
        id={fieldId}
        className={`brand-input brand-textarea ${props.className ?? ''}`}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
      />
      {(error || hint) && (
        <span id={descriptionId} className="brand-field__hint">
          {error ?? hint}
        </span>
      )}
    </div>
  );
}

export function Select({
  label,
  placeholder,
  items,
  ...props
}: Omit<ComponentProps<typeof RadixSelect.Root>, 'children'> & {
  label: string;
  placeholder?: string;
  items: readonly { value: string; label: string; disabled?: boolean }[];
}) {
  const id = useId();
  return (
    <div className="brand-field">
      <label htmlFor={id}>{label}</label>
      <RadixSelect.Root {...props}>
        <RadixSelect.Trigger className="brand-input brand-select" id={id}>
          <RadixSelect.Value placeholder={placeholder} />
          <RadixSelect.Icon>
            <ChevronDown strokeWidth={1.5} aria-hidden="true" />
          </RadixSelect.Icon>
        </RadixSelect.Trigger>
        <RadixSelect.Portal>
          <RadixSelect.Content
            className="brand-select-content"
            position={selectPosition}
            sideOffset={8}
          >
            <RadixSelect.Viewport>
              {items.map((item) => (
                <RadixSelect.Item
                  className="brand-select-item"
                  key={item.value}
                  value={item.value}
                  disabled={item.disabled}
                >
                  <RadixSelect.ItemText>{item.label}</RadixSelect.ItemText>
                  <RadixSelect.ItemIndicator>
                    <Check strokeWidth={1.5} aria-hidden="true" />
                  </RadixSelect.ItemIndicator>
                </RadixSelect.Item>
              ))}
            </RadixSelect.Viewport>
          </RadixSelect.Content>
        </RadixSelect.Portal>
      </RadixSelect.Root>
    </div>
  );
}

export function Switch({
  label,
  id,
  ...props
}: Omit<ComponentProps<typeof RadixSwitch.Root>, 'children'> & { label: string }) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <div className="brand-toggle">
      <RadixSwitch.Root {...props} id={fieldId} className="brand-switch">
        <RadixSwitch.Thumb className="brand-switch__thumb" />
      </RadixSwitch.Root>
      <label htmlFor={fieldId}>{label}</label>
    </div>
  );
}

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

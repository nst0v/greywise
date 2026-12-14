'use client';

import { ArrowRight, CalendarDays, X } from 'lucide-react';
import { Dialog } from 'radix-ui';

import { PageLink } from '@/components/ui/page-link';

import type { ReactNode } from 'react';

export function TariffCheckout({
  label,
  title,
  close,
  description,
  monthly,
  children,
}: {
  label: string;
  title: string;
  close: string;
  description: string;
  monthly?: string;
  children: ReactNode;
}) {
  const Icon = monthly ? CalendarDays : ArrowRight;
  return (
    <Dialog.Root>
      <Dialog.Trigger
        className={`blog-tariff__button${monthly ? ' blog-tariff__button--outline' : ''}`}
      >
        {label}
        <span>
          <Icon size={16} aria-hidden />
        </span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="brand-overlay blog-order__shade" />
        <Dialog.Content className="brand-dialog blog-order">
          <Dialog.Title className="brand-dialog__title">{title}</Dialog.Title>
          <Dialog.Close className="icon-button" aria-label={close}>
            <X size={18} aria-hidden />
          </Dialog.Close>
          {monthly ? <p className="blog-order__monthly">{monthly}</p> : null}
          <Dialog.Description>{description}</Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function QuoteLink({ href, value }: { href: string; value: string }) {
  return (
    <Dialog.Close asChild>
      <PageLink className="blog-tariff__button" href={href}>
        {value}
        <span>
          <ArrowRight size={16} aria-hidden />
        </span>
      </PageLink>
    </Dialog.Close>
  );
}

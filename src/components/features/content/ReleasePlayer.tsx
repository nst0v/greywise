'use client';

import { ArrowUpRight, Play, X } from 'lucide-react';
import { Dialog } from 'radix-ui';

import { usePlayerStore } from '@/modules/player/store';

import type { ReactNode } from 'react';

export function ReleasePlayer({
  title,
  label,
  close,
  openYouTube,
  embed,
  href,
  children,
}: {
  title: string;
  label: string;
  close: string;
  openYouTube: string;
  embed: string;
  href: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root
      onOpenChange={(open) => {
        if (open && usePlayerStore.getState().playing) usePlayerStore.getState().setPlaying(false);
      }}
    >
      <Dialog.Trigger className="music-release" aria-label={label}>
        {children}
        <span className="music-title">
          <Play size={16} aria-hidden />
          {title}
        </span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="brand-overlay music-overlay" />
        <Dialog.Content className="brand-dialog music-player" aria-describedby={undefined}>
          <div className="music-toolbar">
            <Dialog.Title className="brand-dialog__title">{title}</Dialog.Title>
            <Dialog.Close className="icon-button" aria-label={close}>
              <X aria-hidden />
            </Dialog.Close>
          </div>
          <iframe
            title={title}
            src={embed}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-presentation"
          />
          <a className="music-link" href={href} target="_blank" rel="noopener noreferrer">
            {openYouTube}
            <ArrowUpRight aria-hidden size={17} />
          </a>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

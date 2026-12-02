'use client';

import { useTranslations } from 'next-intl';
import { createContext, useContext, useId, useState, type ReactNode } from 'react';

import { PlayCircleButton } from '@/components/ui/primitives';

const PlayerContext = createContext<{
  id: string;
  open: boolean;
  setOpen: (value: boolean) => void;
} | null>(null);

export function MiniPlayerProvider({ children }: { children: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
    <PlayerContext.Provider value={{ id, open, setOpen }}>
      {children}
      <MiniPlayer id={id} open={open} onClose={() => setOpen(false)} />
    </PlayerContext.Provider>
  );
}

export function MiniPlayer({
  id,
  open,
  onClose,
}: {
  id: string;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations('player');
  return (
    <aside aria-label={t('title')} className="mini-player" data-mini-player hidden={!open} id={id}>
      <p role="status">{t('empty')}</p>
      <button className="text-button" onClick={onClose} type="button">
        {t('close')}
      </button>
    </aside>
  );
}

export function MiniPlayerButton() {
  const t = useTranslations('player');
  const player = useContext(PlayerContext);
  if (!player) return null;

  return (
    <PlayCircleButton
      aria-controls={player.id}
      aria-expanded={player.open}
      aria-label={t('open')}
      label={t('enable')}
      onClick={() => player.setOpen(!player.open)}
    />
  );
}

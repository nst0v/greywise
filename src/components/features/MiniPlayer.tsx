'use client';

import { useTranslations } from 'next-intl';
import { createContext, useContext, useState, type ReactNode } from 'react';

const PlayerContext = createContext<{
  open: boolean;
  setOpen: (value: boolean) => void;
} | null>(null);

export function MiniPlayerProvider({ children }: { children: ReactNode }) {
  const t = useTranslations('player');
  const [open, setOpen] = useState(false);

  return (
    <PlayerContext.Provider value={{ open, setOpen }}>
      {children}
      <aside
        aria-label={t('title')}
        className="mini-player"
        data-mini-player
        hidden={!open}
        id="mini-player"
      >
        <p role="status">{t('empty')}</p>
        <button className="text-button" onClick={() => setOpen(false)} type="button">
          {t('close')}
        </button>
      </aside>
    </PlayerContext.Provider>
  );
}

export function MiniPlayerButton() {
  const t = useTranslations('player');
  const player = useContext(PlayerContext);
  if (!player) return null;

  return (
    <button
      aria-controls="mini-player"
      aria-expanded={player.open}
      aria-label={t('open')}
      className="play-circle"
      onClick={() => player.setOpen(!player.open)}
      type="button"
    >
      <svg aria-hidden="true" focusable="false" viewBox="0 0 32 32">
        <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" />
        <path d="m13 10 9 6-9 6Z" fill="currentColor" />
      </svg>
    </button>
  );
}

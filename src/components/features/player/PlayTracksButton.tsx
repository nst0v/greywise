'use client';

import { useTranslations } from 'next-intl';

import { usePlayerControls } from '@/components/features/MiniPlayer';
import { PillButton } from '@/components/ui/primitives';

import type { QueueTrack } from '@/modules/player/store';
import type { ReactNode } from 'react';

export type { QueueTrack } from '@/modules/player/store';
export function PlayTracksButton({
  tracks,
  index = 0,
  children,
}: {
  tracks: QueueTrack[];
  index?: number;
  children?: ReactNode;
}) {
  const t = useTranslations('player');
  const controls = usePlayerControls();
  return (
    <PillButton
      icon="play"
      disabled={!tracks.length}
      onClick={() => controls?.playTracks(tracks, index)}
    >
      {children ?? t('enable')}
    </PillButton>
  );
}

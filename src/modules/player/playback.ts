'use client';

import { usePlayerStore } from './store';

type PlaybackElement = Pick<HTMLMediaElement, 'play'>;
const attempts = new WeakMap<PlaybackElement, object>();

export async function playCurrentTrack(
  element: PlaybackElement,
  report?: (failed: boolean) => void,
): Promise<void> {
  const state = usePlayerStore.getState();
  const trackId = state.queue[state.index]?.id;
  if (!trackId) return;
  const attempt = {};
  attempts.set(element, attempt);
  const isCurrent = () => {
    const current = usePlayerStore.getState();
    return (
      attempts.get(element) === attempt &&
      current.playing &&
      current.queue[current.index]?.id === trackId
    );
  };
  try {
    await element.play();
    if (isCurrent()) report?.(false);
  } catch (error) {
    // Pausing or replacing a source cancels its pending play promise.
    if (
      !isCurrent() ||
      (error && typeof error === 'object' && 'name' in error && error.name === 'AbortError')
    )
      return;
    usePlayerStore.getState().setPlaying(false);
    report?.(true);
  }
}

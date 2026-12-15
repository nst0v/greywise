'use client';

import {
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { PageLink as NextLink } from '@/components/ui/page-link';
import { PlayCircleButton } from '@/components/ui/primitives';
import { isPageHref } from '@/modules/i18n/path';
import { playCurrentTrack } from '@/modules/player/playback';
import { usePlayerStore } from '@/modules/player/store';

import styles from './player/player.module.css';

import type { QueueTrack } from '@/modules/player/store';

type PlayerControls = { id: string; playTracks: (tracks: QueueTrack[], index: number) => void };
const PlayerContext = createContext<PlayerControls | null>(null);
export const usePlayerControls = () => useContext(PlayerContext);
const time = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export function MiniPlayerProvider({ children }: { children: ReactNode }) {
  const id = useId();
  const audio = useRef<HTMLAudioElement>(null);
  const open = usePlayerStore((state) => state.open);
  const close = useCallback(() => usePlayerStore.getState().setOpen(false), []);
  const playTracks = (tracks: QueueTrack[], index: number) => {
    usePlayerStore.getState().setQueue(tracks, index);
    const track = tracks[usePlayerStore.getState().index];
    const element = audio.current;
    if (track && element) {
      const source = `/api/media/audio/${track.id}`;
      if (element.getAttribute('src') !== source) element.src = source;
      // Keep the first play call inside the tap event for mobile Safari.
      void playCurrentTrack(element);
    }
  };
  useEffect(() => {
    void usePlayerStore.persist.rehydrate();
  }, []);
  return (
    <PlayerContext.Provider value={{ id, playTracks }}>
      {children}
      <MiniPlayer id={id} open={open} onClose={close} audioRef={audio} />
    </PlayerContext.Provider>
  );
}

export function MiniPlayer({
  id,
  open,
  onClose,
  audioRef,
}: {
  id: string;
  open: boolean;
  onClose: () => void;
  audioRef?: React.RefObject<HTMLAudioElement | null>;
}) {
  const fallbackRef = useRef<HTMLAudioElement>(null);
  const audio = audioRef ?? fallbackRef;
  const t = useTranslations('player');
  const {
    queue,
    index,
    nextIndex,
    playing,
    volume,
    shuffle,
    repeat,
    setPlaying,
    setQueue,
    setVolume,
    savePosition,
    move,
    toggleShuffle,
    cycleRepeat,
  } = usePlayerStore();
  const track = queue[index];
  const LyricsLink = track?.lyricsHref && isPageHref(track.lyricsHref) ? NextLink : 'a';
  const next = repeat === 'one' ? track : nextIndex === null ? undefined : queue[nextIndex];
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const triggerId = `${id}-trigger`;
  const dismiss = useCallback(() => {
    onClose();
    document.getElementById(triggerId)?.focus({ preventScroll: true });
  }, [onClose, triggerId]);
  useEffect(() => {
    if (!open) return;
    const panel = document.getElementById(id);
    if (!panel) return;
    if (document.activeElement?.id === triggerId) {
      panel.querySelector<HTMLElement>('input,button')?.focus({ preventScroll: true });
    }
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    const revealFocus = (event: FocusEvent) => {
      const target = event.target;
      if (
        !(target instanceof HTMLElement) ||
        !target.matches(':focus-visible') ||
        !target.closest('main, footer, .safety-links') ||
        target.closest('dialog, [role="dialog"]')
      )
        return;
      // Browser focus scrolling can ignore controls already inside the viewport
      // but hidden behind a fixed player.
      const box = target.getBoundingClientRect();
      const player = panel.getBoundingClientRect();
      if (box.bottom > player.top && box.left < player.right && box.right > player.left) {
        target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      }
    };
    panel.addEventListener('keydown', dismissOnEscape);
    document.addEventListener('focusin', revealFocus);
    // Queue, wrapped controls and translated song titles change the panel's height.
    const style = document.documentElement.style;
    const observer = new ResizeObserver(() => {
      style.setProperty('--mini-player-height', `${panel.offsetHeight}px`);
    });
    observer.observe(panel);
    return () => {
      panel.removeEventListener('keydown', dismissOnEscape);
      document.removeEventListener('focusin', revealFocus);
      observer.disconnect();
      style.removeProperty('--mini-player-height');
    };
  }, [dismiss, id, open, triggerId]);
  const listening = useRef({
    track: 0,
    sessionId: '',
    seconds: 0,
    lastPosition: 0,
    started: false,
    lastWall: 0,
    pending: false,
    retryAt: 0,
  });
  const seek = useCallback(
    (value: number) => {
      const element = audio.current;
      if (element && Number.isFinite(value))
        element.currentTime = Math.max(0, Math.min(element.duration || 0, value));
    },
    [audio],
  );
  useEffect(() => {
    const element = audio.current;
    if (!element || !track) return;
    element.volume = volume;
    if (playing) {
      void playCurrentTrack(element, setError);
    } else element.pause();
  }, [audio, track?.id, playing, volume, setPlaying, track]);
  useEffect(() => {
    if (!track || !('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist ?? 'greywiese',
      album: track.album,
      artwork: track.artwork ? [{ src: new URL(track.artwork, window.location.origin).href }] : [],
    });
    const actions: Partial<Record<MediaSessionAction, MediaSessionActionHandler>> = {
      play: () => {
        const element = audio.current;
        if (element) {
          setPlaying(true);
          void playCurrentTrack(element, setError);
        }
      },
      pause: () => setPlaying(false),
      previoustrack: () => move(-1),
      nexttrack: () => move(1),
      seekbackward: (event) => seek((audio.current?.currentTime ?? 0) - (event.seekOffset ?? 10)),
      seekforward: (event) => seek((audio.current?.currentTime ?? 0) + (event.seekOffset ?? 10)),
      seekto: (event) => {
        if (event.seekTime !== undefined) seek(event.seekTime);
      },
    };
    for (const [action, handler] of Object.entries(actions)) {
      try {
        navigator.mediaSession.setActionHandler(action as MediaSessionAction, handler);
      } catch {
        /* Older Safari supports only a subset of actions. */
      }
    }
    return () => {
      for (const action of Object.keys(actions)) {
        try {
          navigator.mediaSession.setActionHandler(action as MediaSessionAction, null);
        } catch {
          /* The same unsupported actions need no cleanup. */
        }
      }
    };
  }, [audio, track, move, setPlaying, seek]);
  useEffect(() => {
    if ('mediaSession' in navigator)
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
  }, [playing]);
  const heartbeat = async (phase: 'start' | 'tick') => {
    const session = listening.current;
    if (!track || session.pending || performance.now() < session.retryAt) return;
    session.pending = true;
    try {
      const response = await fetch(`/api/music/${track.id}/play`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ phase, sessionId: session.sessionId }),
        credentials: 'same-origin',
      });
      session.retryAt =
        performance.now() +
        (response.ok ? 0 : Number(response.headers.get('retry-after') ?? 2) * 1000);
      if (response.ok) {
        session.started = true;
        if (phase === 'tick') session.seconds = Math.max(0, session.seconds - 30);
      }
    } catch {
      session.retryAt = performance.now() + 2000;
    } finally {
      session.pending = false;
    }
  };
  const checkpoint = () => {
    const element = audio.current;
    const current = usePlayerStore.getState();
    if (
      !track ||
      !element ||
      element.readyState === 0 ||
      current.queue[current.index]?.id !== track.id ||
      listening.current.track !== track.id
    )
      return;
    const currentTime = element.currentTime;
    setPosition(currentTime);
    savePosition(track.id, currentTime);
    const session = listening.current;
    const wall = performance.now();
    if (session.track === track.id && !element.paused && !element.seeking) {
      const delta = Math.min((wall - session.lastWall) / 1000, currentTime - session.lastPosition);
      if (delta > 0 && delta < 3) session.seconds += delta;
      if (!session.started) void heartbeat('start');
      else if (session.seconds >= 30) void heartbeat('tick');
    }
    session.lastPosition = currentTime;
    session.lastWall = wall;
    if (
      'mediaSession' in navigator &&
      navigator.mediaSession.setPositionState &&
      Number.isFinite(element.duration) &&
      element.duration > 0
    ) {
      try {
        navigator.mediaSession.setPositionState({
          duration: element.duration,
          playbackRate: element.playbackRate,
          position: Math.min(currentTime, element.duration),
        });
      } catch {
        /* Safari may report a stale duration while changing tracks. */
      }
    }
  };
  const loaded = () => {
    const element = audio.current;
    if (!element || !track) return;
    const length = Number.isFinite(element.duration) ? element.duration : 0;
    const saved = usePlayerStore.getState().positions[track.id] ?? 0;
    element.currentTime = saved < length - 1 ? saved : 0;
    setDuration(length);
    setPosition(element.currentTime);
    setError(false);
    listening.current = {
      track: track.id,
      sessionId: crypto.randomUUID(),
      seconds: 0,
      lastPosition: element.currentTime,
      started: false,
      lastWall: performance.now(),
      pending: false,
      retryAt: 0,
    };
  };
  const ended = () => {
    const current = usePlayerStore.getState();
    if (!track || !audio.current?.ended || current.queue[current.index]?.id !== track.id) return;
    if (track) savePosition(track.id, 0);
    const before = usePlayerStore.getState().index;
    move(1, true);
    if (
      usePlayerStore.getState().index === before &&
      usePlayerStore.getState().playing &&
      audio.current
    ) {
      audio.current.currentTime = 0;
      void playCurrentTrack(audio.current, setError);
    }
  };
  const toggle = () => {
    if (playing) setPlaying(false);
    else if (audio.current) {
      setPlaying(true);
      void playCurrentTrack(audio.current, setError);
    }
  };
  return (
    <>
      {/* Lyrics are linked as the text alternative; audio has no visual caption track. */}
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio
        ref={audio}
        src={track ? `/api/media/audio/${track.id}` : undefined}
        preload="metadata"
        onLoadedMetadata={loaded}
        onTimeUpdate={checkpoint}
        onPause={() => {
          checkpoint();
          if (audio.current?.paused && audio.current.readyState > 0 && !audio.current.ended)
            setPlaying(false);
        }}
        onEnded={ended}
        onError={() => {
          if (!audio.current?.error) return;
          setError(true);
          setPlaying(false);
        }}
      />
      {next && next.id !== track?.id ? (
        <audio src={`/api/media/audio/${next.id}`} preload="auto" aria-hidden="true" muted />
      ) : null}
      <aside
        aria-label={t('title')}
        className="mini-player"
        data-mini-player
        hidden={!open}
        id={id}
      >
        {track ? (
          <>
            <div className={styles.meta}>
              <strong>{track.title}</strong>
              <span className={styles.time}>
                {time(position)} / {time(duration)}
              </span>
            </div>
            <input
              className={styles.seek}
              type="range"
              min={0}
              max={duration || track.duration || 0}
              step={5}
              value={position}
              onChange={(event) => seek(Number(event.target.value))}
              aria-label={t('seek')}
            />
            <div className={styles.controls}>
              <button
                type="button"
                onClick={toggleShuffle}
                aria-pressed={shuffle}
                aria-label={t('shuffle')}
              >
                <Shuffle aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => (position > 3 ? seek(0) : move(-1))}
                aria-label={t('previous')}
              >
                <SkipBack aria-hidden="true" />
              </button>
              <button type="button" onClick={toggle} aria-label={playing ? t('pause') : t('play')}>
                {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
              </button>
              <button type="button" onClick={() => move(1)} aria-label={t('next')}>
                <SkipForward aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={cycleRepeat}
                aria-pressed={repeat !== 'off'}
                aria-label={
                  repeat === 'one'
                    ? t('repeatOne')
                    : repeat === 'all'
                      ? t('repeatAll')
                      : t('repeatOff')
                }
              >
                {repeat === 'one' ? <Repeat1 aria-hidden="true" /> : <Repeat aria-hidden="true" />}
              </button>
              <label className={styles.volume}>
                <Volume2 aria-hidden="true" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(event) => setVolume(Number(event.target.value))}
                  aria-label={t('volume')}
                />
              </label>
              <button
                type="button"
                aria-expanded={showQueue}
                onClick={() => setShowQueue(!showQueue)}
                aria-label={t('queue')}
              >
                <ListMusic aria-hidden="true" />
              </button>
            </div>
            {track.lyricsHref ? (
              <LyricsLink href={track.lyricsHref}>{t('lyrics')}</LyricsLink>
            ) : null}
            {showQueue ? (
              <ol aria-label={t('queue')} className={styles.queue}>
                {queue.map((item, itemIndex) => (
                  <li key={`${item.id}-${itemIndex}`}>
                    <button
                      type="button"
                      aria-current={itemIndex === index ? 'true' : undefined}
                      onClick={() => setQueue(queue, itemIndex)}
                    >
                      {item.title}
                    </button>
                  </li>
                ))}
              </ol>
            ) : null}
            {error ? <p role="alert">{t('error')}</p> : null}
          </>
        ) : (
          <p role="status">{t('empty')}</p>
        )}
        <button className="text-button" onClick={dismiss} type="button">
          {t('close')}
        </button>
      </aside>
    </>
  );
}
export function MiniPlayerButton() {
  const t = useTranslations('player');
  const player = useContext(PlayerContext);
  const open = usePlayerStore((state) => state.open);
  const hasTrack = usePlayerStore((state) => Boolean(state.queue[state.index]));
  if (!player || !hasTrack) return null;
  return (
    <PlayCircleButton
      id={`${player.id}-trigger`}
      aria-controls={player.id}
      aria-expanded={open}
      aria-label={t('open')}
      label={t('enable')}
      onClick={() => usePlayerStore.getState().setOpen(!open)}
    />
  );
}

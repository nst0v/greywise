'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { QueueTrack, SavedPlayerState } from './storage-schema';
import type { PersistStorage } from 'zustand/middleware';

export type { QueueTrack } from './storage-schema';

export type RepeatMode = 'off' | 'all' | 'one';
export function nextQueueIndex(
  length: number,
  current: number,
  direction: 1 | -1,
  shuffle: boolean,
  repeat: RepeatMode,
  ended = false,
  random = Math.random(),
): number | null {
  if (length === 0) return null;
  if (ended && repeat === 'one') return current;
  if (shuffle && length > 1) {
    const offset = 1 + Math.min(length - 2, Math.floor(Math.max(0, random) * (length - 1)));
    return (current + offset) % length;
  }
  const next = current + direction;
  if (next >= 0 && next < length) return next;
  return repeat === 'all' ? (next + length) % length : null;
}
type PlayerState = {
  queue: QueueTrack[];
  index: number;
  nextIndex: number | null;
  playing: boolean;
  open: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  volume: number;
  positions: Record<string, number>;
  setQueue: (queue: QueueTrack[], index?: number) => void;
  setPlaying: (playing: boolean) => void;
  setOpen: (open: boolean) => void;
  setVolume: (volume: number) => void;
  savePosition: (id: number, position: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  move: (direction: 1 | -1, ended?: boolean) => void;
};
const playerStorage: PersistStorage<Partial<SavedPlayerState> & { nextIndex?: number | null }> = {
  getItem: async (key) => {
    let raw: string | null;
    try {
      raw = localStorage.getItem(key);
    } catch {
      return null;
    }
    if (raw === null) return null;
    const envelope: unknown = JSON.parse(raw);
    if (!envelope || typeof envelope !== 'object') return null;
    const version: unknown = Reflect.get(envelope, 'version');
    const persistedVersion = typeof version === 'number' ? version : undefined;
    // Let Zustand retain its existing version-mismatch handling without loading unused schemas.
    if (persistedVersion !== undefined && persistedVersion !== 0)
      return { state: {}, version: persistedVersion };
    const saved: unknown = Reflect.get(envelope, 'state');
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return null;
    const before = usePlayerStore.getState();
    const { parseSavedPlayerState } = await import('./storage-schema');
    const parsed = parseSavedPlayerState(saved);
    if (!parsed.success) return null;
    const current = usePlayerStore.getState();
    // A user action during the schema download wins over an older saved queue or preferences.
    if (
      current.queue !== before.queue ||
      current.index !== before.index ||
      current.playing !== before.playing ||
      current.volume !== before.volume ||
      current.positions !== before.positions ||
      current.shuffle !== before.shuffle ||
      current.repeat !== before.repeat
    )
      return null;
    const index = Math.max(0, Math.min(parsed.data.index, parsed.data.queue.length - 1));
    const state = {
      ...parsed.data,
      index,
      nextIndex: nextQueueIndex(
        parsed.data.queue.length,
        index,
        1,
        parsed.data.shuffle,
        parsed.data.repeat,
      ),
    };
    return { state, version: persistedVersion };
  },
  setItem: (key, value) => {
    const serialized = JSON.stringify(value);
    try {
      localStorage.setItem(key, serialized);
    } catch {
      /* Playback stays in memory when storage is disabled or full. */
    }
  },
  removeItem: (key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      /* No persisted data is available when storage is disabled. */
    }
  },
};

export const usePlayerStore = create<PlayerState>()(
  persist(
    (set) => ({
      queue: [],
      index: 0,
      nextIndex: null,
      playing: false,
      open: false,
      shuffle: false,
      repeat: 'off',
      volume: 0.8,
      positions: {},
      setQueue: (queue, requestedIndex = 0) =>
        set((state) => {
          const index = Math.max(0, Math.min(queue.length - 1, requestedIndex));
          return {
            queue,
            index,
            nextIndex: nextQueueIndex(queue.length, index, 1, state.shuffle, state.repeat),
            playing: queue.length > 0,
            open: true,
          };
        }),
      setPlaying: (playing) => set({ playing }),
      setOpen: (open) => set({ open }),
      setVolume: (volume) => {
        if (Number.isFinite(volume)) set({ volume: Math.max(0, Math.min(1, volume)) });
      },
      savePosition: (id, position) => {
        if (Number.isFinite(position) && position >= 0)
          set((state) => ({ positions: { ...state.positions, [id]: Math.floor(position) } }));
      },
      toggleShuffle: () =>
        set((state) => ({
          shuffle: !state.shuffle,
          nextIndex: nextQueueIndex(
            state.queue.length,
            state.index,
            1,
            !state.shuffle,
            state.repeat,
          ),
        })),
      cycleRepeat: () =>
        set((state) => {
          const repeat = state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off';
          return {
            repeat,
            nextIndex: nextQueueIndex(state.queue.length, state.index, 1, state.shuffle, repeat),
          };
        }),
      move: (direction, ended = false) =>
        set((state) => {
          const next =
            direction === 1 && !(ended && state.repeat === 'one')
              ? state.nextIndex
              : nextQueueIndex(
                  state.queue.length,
                  state.index,
                  direction,
                  state.shuffle,
                  state.repeat,
                  ended,
                );
          return next === null
            ? { playing: false }
            : {
                index: next,
                playing: true,
                nextIndex: nextQueueIndex(state.queue.length, next, 1, state.shuffle, state.repeat),
              };
        }),
    }),
    {
      name: 'greywiese-player',
      storage: playerStorage,
      skipHydration: true,
      partialize: ({ queue, index, volume, positions, shuffle, repeat }) => ({
        queue,
        index,
        volume,
        positions,
        shuffle,
        repeat,
      }),
    },
  ),
);

'use client';

import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

const queueTrackSchema = z.object({
  id: z.number().int().positive(),
  title: z.string(),
  artist: z.string().optional(),
  album: z.string().optional(),
  artwork: z.string().optional(),
  lyricsHref: z.string().optional(),
  duration: z.number().nonnegative().optional(),
});
export type QueueTrack = z.infer<typeof queueTrackSchema>;
const savedPlayerSchema = z.object({
  queue: z.array(queueTrackSchema),
  index: z.number().int().nonnegative(),
  volume: z.number().min(0).max(1),
  positions: z.record(z.string(), z.number().nonnegative()),
  shuffle: z.boolean(),
  repeat: z.enum(['off', 'all', 'one']),
});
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
      storage: createJSONStorage(() => ({
        getItem: (key) => {
          try {
            return localStorage.getItem(key);
          } catch {
            return null;
          }
        },
        setItem: (key, value) => {
          try {
            localStorage.setItem(key, value);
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
      })),
      merge: (saved, current) => {
        const parsed = savedPlayerSchema.safeParse(saved);
        if (!parsed.success) return current;
        const index = Math.max(0, Math.min(parsed.data.index, parsed.data.queue.length - 1));
        return {
          ...current,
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
      },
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

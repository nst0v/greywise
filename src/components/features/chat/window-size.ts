import { z } from 'zod';

const storageKey = 'greywiese:chat-size';
const dimension = z.number().positive().max(16384);
const size = z.object({ width: dimension, height: dimension });
const preferences = z.object({ desktop: size.optional(), mobile: size.optional() });
export type WindowSize = z.infer<typeof size>;
export type WindowSizes = z.infer<typeof preferences>;

export function readWindowSizes(): WindowSizes {
  try {
    return preferences.safeParse(JSON.parse(localStorage.getItem(storageKey) ?? '{}')).data ?? {};
  } catch {
    return {};
  }
}

export function saveWindowSizes(sizes: WindowSizes) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(sizes));
  } catch {
    // The current page keeps its own preference in memory.
  }
}

export type Edge = 'left' | 'top' | 'corner';

export function resizeFrom(origin: WindowSize, edge: Edge, dx: number, dy: number): WindowSize {
  // The bottom right stays fixed. CSS constrains the result to the available viewport.
  return {
    width: edge === 'top' ? origin.width : Math.max(1, origin.width - dx),
    height: edge === 'left' ? origin.height : Math.max(1, origin.height - dy),
  };
}

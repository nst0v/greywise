import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    },
  });
});

import { nextQueueIndex, usePlayerStore } from './store';

beforeEach(() =>
  usePlayerStore.setState({
    queue: [],
    index: 0,
    nextIndex: null,
    playing: false,
    positions: {},
    volume: 0.8,
    shuffle: false,
    repeat: 'off',
  }),
);
describe('persistent player queue', () => {
  it('ignores malformed browser storage and keeps playing when storage is disabled', async () => {
    localStorage.setItem(
      'greywiese-player',
      JSON.stringify({ state: { queue: [{ id: 'forged' }], volume: 9 }, version: 0 }),
    );
    await usePlayerStore.persist.rehydrate();
    expect(usePlayerStore.getState()).toMatchObject({ queue: [], volume: 0.8 });
    const unavailable = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('Storage disabled');
    });
    try {
      expect(() => usePlayerStore.getState().setQueue([{ id: 1, title: 'one' }])).not.toThrow();
      expect(usePlayerStore.getState().playing).toBe(true);
    } finally {
      unavailable.mockRestore();
    }
  });

  it('handles boundaries, single-track queues, shuffle and repeat without invalid indices', () => {
    expect(nextQueueIndex(0, 0, 1, false, 'all')).toBeNull();
    expect(nextQueueIndex(2, 1, 1, false, 'off')).toBeNull();
    expect(nextQueueIndex(2, 1, 1, false, 'all')).toBe(0);
    expect(nextQueueIndex(2, 0, -1, false, 'all')).toBe(1);
    expect(nextQueueIndex(2, 1, 1, false, 'one', true)).toBe(1);
    expect(nextQueueIndex(1, 0, 1, true, 'off')).toBeNull();
    for (const random of [0, 0.3, 0.99999, 1]) {
      const next = nextQueueIndex(4, 2, 1, true, 'off', false, random);
      expect(next).not.toBe(2);
      expect(next).toBeGreaterThanOrEqual(0);
      expect(next).toBeLessThan(4);
    }
  });
  it('retains the queue, playback position and volume while moving between tracks', async () => {
    usePlayerStore.getState().setQueue([
      { id: 1, title: 'one' },
      { id: 2, title: 'two' },
    ]);
    usePlayerStore.getState().savePosition(1, 42.8);
    usePlayerStore.getState().setVolume(0.3);
    usePlayerStore.getState().move(1);
    expect(usePlayerStore.getState()).toMatchObject({
      index: 1,
      volume: 0.3,
      positions: { '1': 42 },
      playing: true,
      open: true,
    });
    usePlayerStore.getState().move(1);
    expect(usePlayerStore.getState().playing).toBe(false);
    expect(usePlayerStore.getState().queue).toHaveLength(2);
    usePlayerStore.getState().setVolume(NaN);
    expect(usePlayerStore.getState().volume).toBe(0.3);
    const saved = localStorage.getItem('greywiese-player');
    usePlayerStore.setState({ queue: [], index: 0, volume: 1, positions: {} });
    if (saved) localStorage.setItem('greywiese-player', saved);
    await usePlayerStore.persist.rehydrate();
    expect(usePlayerStore.getState()).toMatchObject({
      index: 1,
      volume: 0.3,
      positions: { '1': 42 },
      playing: false,
    });
    expect(usePlayerStore.getState().queue).toHaveLength(2);
  });

  it('uses the preloaded shuffled selection when the user advances', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValueOnce(0.99).mockReturnValue(0);
    try {
      usePlayerStore.getState().setQueue([
        { id: 1, title: 'one' },
        { id: 2, title: 'two' },
        { id: 3, title: 'three' },
      ]);
      usePlayerStore.getState().toggleShuffle();
      const planned = usePlayerStore.getState().nextIndex;
      expect(planned).not.toBe(0);
      usePlayerStore.getState().move(1);
      expect(usePlayerStore.getState().index).toBe(planned);
      usePlayerStore.getState().cycleRepeat();
      usePlayerStore.getState().cycleRepeat();
      const current = usePlayerStore.getState().index;
      usePlayerStore.getState().move(1, true);
      expect(usePlayerStore.getState().index).toBe(current);
    } finally {
      random.mockRestore();
    }
  });
});

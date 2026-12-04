import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const values = new Map<string, string>();
let schemaLoads = 0;
let gate: Promise<void> | undefined;
const savedState = {
  queue: [
    { id: 1, title: 'Первый' },
    { id: 2, title: 'Другий', duration: 8 },
  ],
  index: 999,
  volume: 0.3,
  positions: { '1': 42.5 },
  shuffle: false,
  repeat: 'all',
};
const save = (state: unknown = savedState, version: unknown = 0) =>
  values.set('greywiese-player', JSON.stringify({ state, version }));
const loadStore = () => import('./store');

beforeEach(() => {
  vi.resetModules();
  vi.doUnmock('./storage-schema');
  values.clear();
  schemaLoads = 0;
  gate = undefined;
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
  vi.doMock('./storage-schema', async (importOriginal) => {
    schemaLoads++;
    if (gate) await gate;
    return importOriginal<typeof import('./storage-schema')>();
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.doUnmock('./storage-schema');
});

describe('validated asynchronous player restoration', () => {
  it('does not request the persisted-state validator for a new visitor with no saved queue', async () => {
    const { usePlayerStore } = await loadStore();
    await usePlayerStore.persist.rehydrate();
    expect(schemaLoads).toBe(0);
    expect(usePlayerStore.getState()).toMatchObject({
      queue: [],
      index: 0,
      nextIndex: null,
      volume: 0.8,
      playing: false,
    });
    expect(usePlayerStore.persist.hasHydrated()).toBe(true);
  });
  it('preserves memory playback with blocked browser reads, writes and removals', async () => {
    vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
      throw new Error('Blocked');
    });
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('Blocked');
    });
    vi.spyOn(localStorage, 'removeItem').mockImplementation(() => {
      throw new Error('Blocked');
    });
    const { usePlayerStore } = await loadStore();
    await usePlayerStore.persist.rehydrate();
    expect(schemaLoads).toBe(0);
    expect(() => usePlayerStore.getState().setQueue([{ id: 3, title: 'Новый' }])).not.toThrow();
    expect(usePlayerStore.getState().playing).toBe(true);
    expect(() => usePlayerStore.persist.clearStorage()).not.toThrow();
  });
  it('keeps malformed JSON on Zustand’s existing hydration error path without merging fields', async () => {
    values.set('greywiese-player', '{');
    const { usePlayerStore } = await loadStore();
    await usePlayerStore.persist.rehydrate();
    expect(schemaLoads).toBe(0);
    expect(usePlayerStore.persist.hasHydrated()).toBe(false);
    expect(usePlayerStore.getState()).toMatchObject({ queue: [], volume: 0.8 });
  });
  it.each([
    { ...savedState, volume: 9 },
    { ...savedState, queue: [{ id: 'forged', title: 'Wrong' }] },
    { ...savedState, positions: { '1': -1 } },
    { ...savedState, index: 1.5 },
    { ...savedState, repeat: 'forever' },
  ])('validates every saved field before restoring any of them', async (state) => {
    save(state);
    const { usePlayerStore } = await loadStore();
    await usePlayerStore.persist.rehydrate();
    expect(schemaLoads).toBe(1);
    expect(usePlayerStore.getState()).toMatchObject({
      queue: [],
      volume: 0.8,
      positions: {},
      index: 0,
      repeat: 'off',
    });
  });
  it.each([undefined, 0, 'legacy-text'])(
    'preserves accepted version metadata and the original clamp/next-index semantics (%s)',
    async (version) => {
      values.set(
        'greywiese-player',
        JSON.stringify({
          state: { ...savedState, playing: true, open: true, unexpected: 'hidden' },
          ...(version === undefined ? {} : { version }),
        }),
      );
      const { usePlayerStore } = await loadStore();
      await usePlayerStore.persist.rehydrate();
      expect(usePlayerStore.getState()).toMatchObject({
        index: 1,
        nextIndex: 0,
        volume: 0.3,
        positions: { '1': 42.5 },
        playing: false,
        open: false,
        repeat: 'all',
      });
      expect(usePlayerStore.getState().queue).toEqual(savedState.queue);
      expect(usePlayerStore.getState()).not.toHaveProperty('unexpected');
    },
  );
  it('retains Zustand’s version-mismatch rejection without loading an unused validator', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    save(savedState, 1);
    const { usePlayerStore } = await loadStore();
    await usePlayerStore.persist.rehydrate();
    expect(schemaLoads).toBe(0);
    expect(usePlayerStore.getState()).toMatchObject({ queue: [], volume: 0.8 });
    expect(error).toHaveBeenCalled();
  });
  it('restores a valid empty queue without inventing a next track', async () => {
    save({ ...savedState, queue: [], index: 42 });
    const { usePlayerStore } = await loadStore();
    await usePlayerStore.persist.rehydrate();
    expect(usePlayerStore.getState()).toMatchObject({ queue: [], index: 0, nextIndex: null });
  });
  it('does not overwrite a new queue or delay the synchronous Safari play call while validation loads', async () => {
    let release: (() => void) | undefined;
    gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    save();
    const { usePlayerStore } = await loadStore();
    const { playCurrentTrack } = await import('./playback');
    const hydration = usePlayerStore.persist.rehydrate();
    await vi.waitFor(() => expect(schemaLoads).toBe(1));
    usePlayerStore.getState().setQueue([{ id: 3, title: 'Новая песня' }]);
    const audio = { play: vi.fn().mockResolvedValue(undefined) };
    const playback = playCurrentTrack(audio);
    expect(audio.play).toHaveBeenCalledOnce();
    if (!release) throw new Error('Missing schema gate');
    release();
    await hydration;
    await playback;
    expect(usePlayerStore.getState()).toMatchObject({
      queue: [{ id: 3 }],
      index: 0,
      playing: true,
      volume: 0.8,
    });
  });
  it('allows opening the player during restoration without losing its saved queue', async () => {
    let release: (() => void) | undefined;
    gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    save();
    const { usePlayerStore } = await loadStore();
    const hydration = usePlayerStore.persist.rehydrate();
    await vi.waitFor(() => expect(schemaLoads).toBe(1));
    usePlayerStore.getState().setOpen(true);
    if (!release) throw new Error('Missing schema gate');
    release();
    await hydration;
    expect(usePlayerStore.getState()).toMatchObject({
      queue: savedState.queue,
      open: true,
      playing: false,
    });
  });
});

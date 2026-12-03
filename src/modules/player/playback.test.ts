import { beforeEach, describe, expect, it, vi } from 'vitest';

import { playCurrentTrack } from './playback';
import { usePlayerStore } from './store';

beforeEach(() => {
  usePlayerStore.setState({ queue: [{ id: 1, title: 'one' }], index: 0, playing: true });
});

function pendingPlayback() {
  let reject: (error: Error) => void = (error) => {
    throw error;
  };
  const promise = new Promise<void>((_resolve, rejectPromise) => {
    reject = rejectPromise;
  });
  return { promise, reject };
}

describe('pending audio playback', () => {
  it('clears errors after the current attempt starts', async () => {
    const report = vi.fn();
    await playCurrentTrack({ play: async () => {} }, report);
    expect(report).toHaveBeenCalledWith(false);
    expect(usePlayerStore.getState().playing).toBe(true);
  });

  it('stops and reports a genuine failure for the current intended track', async () => {
    const report = vi.fn();
    await playCurrentTrack(
      {
        play: async () => {
          throw new Error('Unsupported file');
        },
      },
      report,
    );
    expect(report).toHaveBeenCalledWith(true);
    expect(usePlayerStore.getState().playing).toBe(false);
  });

  it('ignores AbortError cancellation without stopping a newer playback intent', async () => {
    const report = vi.fn();
    await playCurrentTrack(
      {
        play: async () => {
          throw new DOMException('Source replaced', 'AbortError');
        },
      },
      report,
    );
    expect(report).not.toHaveBeenCalled();
    expect(usePlayerStore.getState().playing).toBe(true);
  });

  it('ignores a rejection after the user pauses or changes tracks', async () => {
    for (const changeTrack of [false, true]) {
      usePlayerStore.setState({ queue: [{ id: 1, title: 'one' }], index: 0, playing: true });
      const { promise, reject } = pendingPlayback();
      const report = vi.fn();
      const pending = playCurrentTrack({ play: () => promise }, report);
      if (changeTrack) usePlayerStore.getState().setQueue([{ id: 2, title: 'two' }]);
      else usePlayerStore.getState().setPlaying(false);
      reject(new Error('Old request failed'));
      await pending;
      expect(report).not.toHaveBeenCalled();
      expect(usePlayerStore.getState().playing).toBe(changeTrack);
    }
  });

  it('ignores an older attempt even when the new attempt targets the same track', async () => {
    const { promise, reject } = pendingPlayback();
    const element = { play: vi.fn().mockReturnValueOnce(promise).mockResolvedValue(undefined) };
    const report = vi.fn();
    const pending = playCurrentTrack(element, report);
    await playCurrentTrack(element, report);
    reject(new Error('Superseded request'));
    await pending;
    expect(report).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith(false);
    expect(usePlayerStore.getState().playing).toBe(true);
  });

  it('does not request playback without a selected track', async () => {
    usePlayerStore.setState({ queue: [], index: 0 });
    const element = { play: vi.fn() };
    await playCurrentTrack(element);
    expect(element.play).not.toHaveBeenCalled();
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';

import { currentTheme, restoreTheme, themeKey, toggleTheme, watchTheme } from './theme';

function browser(dark: boolean) {
  const scheme = Object.assign(new EventTarget(), { matches: dark });
  const window = Object.assign(new EventTarget(), { matchMedia: () => scheme });
  const dataset: Record<string, string> = {};
  const setItem = vi.fn();
  vi.stubGlobal('localStorage', { setItem });
  vi.stubGlobal('window', window);
  vi.stubGlobal('document', { documentElement: { dataset } });
  return { scheme, window, dataset, setItem };
}

afterEach(() => vi.unstubAllGlobals());

describe('portal appearance', () => {
  it('uses the system until the first manual choice, even with no persistent storage', () => {
    const { dataset, scheme, setItem } = browser(true);
    expect(currentTheme()).toBe('dark');
    setItem.mockImplementation(() => {
      throw new Error('Storage disabled');
    });
    toggleTheme();
    expect(setItem).toHaveBeenCalledWith(themeKey, 'light');
    delete dataset.theme;
    restoreTheme();
    expect(dataset.theme).toBe('light');
    expect(currentTheme()).toBe('light');
    scheme.dispatchEvent(new Event('change'));
    expect(currentTheme()).toBe('light');
    toggleTheme();
    expect(currentTheme()).toBe('dark');
  });

  it('restores a valid saved theme after the root is replaced and leaves the system default alone', () => {
    const { dataset } = browser(true);
    const getItem = vi.fn().mockReturnValueOnce('invalid').mockReturnValue('light');
    vi.stubGlobal('localStorage', { getItem });
    const update = vi.fn();
    const stop = watchTheme(update);
    restoreTheme();
    expect(dataset.theme).toBeUndefined();
    restoreTheme();
    expect(dataset.theme).toBe('light');
    restoreTheme();
    expect(update).toHaveBeenCalledTimes(1);
    stop();
  });

  it('accepts a choice from another tab, ignores arbitrary values and detaches listeners', () => {
    const { window, dataset, scheme } = browser(false);
    const update = vi.fn();
    const unsubscribe = watchTheme(update);
    const store = (key: string, value: string) =>
      window.dispatchEvent(Object.assign(new Event('storage'), { key, newValue: value }));
    store('unrelated', 'dark');
    expect(update).not.toHaveBeenCalled();
    store(themeKey, 'dark');
    expect(currentTheme()).toBe('dark');
    store(themeKey, 'invalid');
    expect(dataset.theme).toBeUndefined();
    expect(currentTheme()).toBe('light');
    unsubscribe();
    store(themeKey, 'dark');
    scheme.dispatchEvent(new Event('change'));
    expect(update).toHaveBeenCalledTimes(2);
  });
});

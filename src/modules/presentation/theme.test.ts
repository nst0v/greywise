import { afterEach, describe, expect, it, vi } from 'vitest';

import { currentTheme, themeKey, toggleTheme, watchTheme } from './theme';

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
    const { scheme, setItem } = browser(true);
    expect(currentTheme()).toBe('dark');
    setItem.mockImplementation(() => {
      throw new Error('Storage disabled');
    });
    toggleTheme();
    expect(setItem).toHaveBeenCalledWith(themeKey, 'light');
    expect(currentTheme()).toBe('light');
    scheme.dispatchEvent(new Event('change'));
    expect(currentTheme()).toBe('light');
    toggleTheme();
    expect(currentTheme()).toBe('dark');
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

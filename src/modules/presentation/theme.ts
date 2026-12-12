export type Theme = 'light' | 'dark';
export const themeKey = 'greywiese:theme';
const system = '(prefers-color-scheme: dark)';
const transient = new WeakMap<Document, Theme>();

// Only fixed literals enter this nonce-protected, pre-paint script. The saved
// value is checked before it can become an attribute on the document.
export const themeBootstrap = `try{const t=localStorage.getItem("${themeKey}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}`;

function override(value: string | null | undefined): Theme | undefined {
  return value === 'light' || value === 'dark' ? value : undefined;
}

export function restoreTheme() {
  let choice = transient.get(document);
  if (!choice) {
    try {
      choice = override(localStorage.getItem(themeKey));
    } catch {
      return;
    }
  }
  if (!choice || choice === document.documentElement.dataset.theme) return;
  document.documentElement.dataset.theme = choice;
  window.dispatchEvent(new Event('greywiese:theme-change'));
}

export function currentTheme(): Theme {
  return (
    override(document.documentElement.dataset.theme) ??
    (window.matchMedia(system).matches ? 'dark' : 'light')
  );
}

export function watchTheme(update: () => void) {
  const scheme = window.matchMedia(system);
  function sync(event: StorageEvent) {
    if (event.key !== themeKey && event.key !== null) return;
    transient.delete(document);
    const theme = override(event.newValue);
    if (theme) document.documentElement.dataset.theme = theme;
    else delete document.documentElement.dataset.theme;
    update();
  }
  scheme.addEventListener('change', update);
  window.addEventListener('storage', sync);
  window.addEventListener('greywiese:theme-change', update);
  return () => {
    scheme.removeEventListener('change', update);
    window.removeEventListener('storage', sync);
    window.removeEventListener('greywiese:theme-change', update);
  };
}

export function toggleTheme() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem(themeKey, next);
    transient.delete(document);
  } catch {
    transient.set(document, next);
  }
  window.dispatchEvent(new Event('greywiese:theme-change'));
}

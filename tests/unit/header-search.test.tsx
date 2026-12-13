import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

const searchModule = vi.hoisted(() => ({ loaded: vi.fn() }));
vi.mock('@/components/features/forum/search', () => {
  searchModule.loaded();
  return { ForumSearch: () => null };
});

import { HeaderSearch } from '@/components/features/forum/HeaderSearch';

const copy = { label: 'Пошук', loading: 'Шукаємо розмови…' };

it('keeps the initial header usable without loading the interactive forum search graph', () => {
  const html = renderToStaticMarkup(
    <HeaderSearch locale="uk" label={copy.label} loadingLabel={copy.loading} />,
  );
  expect(html).toContain('<summary title="Пошук">');
  expect(html).toContain('<span class="sr-only">Пошук</span></summary>');
  expect(html).toContain('<noscript><a href="/uk/search">Пошук</a></noscript>');
  expect(html).not.toContain('role="status"');
  expect(searchModule.loaded).not.toHaveBeenCalled();
});

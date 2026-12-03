import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

import { ContentDiscussion } from '@/components/features/forum/ContentDiscussion';

const find = vi.hoisted(() => vi.fn());
vi.mock('@/modules/public-content/service', () => ({
  contentViewer: () => ({ payload: { find }, req: {} }),
}));

it.each([
  ['ru', 'Наши разговоры', 'Ответы: 2'],
  ['uk', 'Наші розмови', 'Відповіді: 2'],
] as const)('loads its own %s forum messages on content routes', async (locale, title, count) => {
  find
    .mockResolvedValueOnce({ docs: [{ id: 12, repliesCount: 2 }] })
    .mockResolvedValueOnce({ docs: [{ id: 5, markdown: 'Перший відгук', body: {} }] });
  const result = renderToStaticMarkup(
    await ContentDiscussion({ collection: 'videos', id: 3, locale }),
  );
  expect(result).toContain(title);
  expect(result).toContain(count);
  expect(result).toContain(`/${locale}/community/t/12-discussion`);
  expect(result).toContain('Перший відгук');
});

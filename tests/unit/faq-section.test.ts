import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { FaqSection } from '@/components/features/content/FaqSection';
import { contentCopy } from '@/modules/public-content/copy';
import { resolveSitePolicy } from '@/modules/settings/policy';
import { getSitePolicy } from '@/modules/settings/runtime';

vi.mock('@/modules/settings/runtime', () => ({ getSitePolicy: vi.fn() }));

const questions = [{ question: 'Який перший крок?', answer: 'Заспівай один куплет.' }];

describe('course FAQ and page builder', () => {
  it('omits empty blocks before reading site settings', async () => {
    expect(await FaqSection({ locale: 'ru', questions: [] })).toBeNull();
    expect(getSitePolicy).not.toHaveBeenCalled();
  });

  it('keeps the editor title and local replies when public questions are disabled', async () => {
    vi.mocked(getSitePolicy).mockResolvedValueOnce(
      resolveSitePolicy({ featureOverrides: [{ feature: 'questions', enabled: false }] }),
    );
    const title = 'Про заняття';
    const markup = renderToStaticMarkup(await FaqSection({ locale: 'uk', questions, title }));
    expect(markup).toContain(title);
    expect(markup).toContain(questions[0]?.question);
    expect(markup).not.toContain('href=');
    expect(markup).not.toContain(contentCopy('uk').faqChat.ask);
  });

  it('links to the localized question form without including any message text', async () => {
    vi.mocked(getSitePolicy).mockResolvedValueOnce(resolveSitePolicy({}));
    const markup = renderToStaticMarkup(await FaqSection({ locale: 'uk', questions }));
    expect(markup).toContain('href="/uk/questions#ask"');
    expect(markup).toContain(contentCopy('uk').faqChat.ask);
    expect(markup).not.toContain('<form');
  });
});

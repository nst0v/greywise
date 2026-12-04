import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const find = vi.hoisted(() => vi.fn());
vi.mock('@/lib/payload', () => ({ getPayloadClient: async () => ({ find }) }));
vi.mock('@/components/features/StructuredData', () => ({ StructuredData: () => null }));
vi.mock('@/i18n/messages', () => ({
  getCatalog: async () => ({ legal: { version: 'Версия {version}', review: 'Проверка текста' } }),
}));

import { LegalDocument } from '@/components/features/legal/LegalDocument';

beforeEach(() => find.mockReset());

describe('legal document rich text boundary', () => {
  it('escapes text and discards executable links, raw attributes and private upload data', async () => {
    find.mockResolvedValue({
      docs: [
        {
          title: 'Правила',
          documentVersion: '1',
          body: {
            root: {
              children: [
                {
                  type: 'paragraph',
                  onclick: 'private-handler',
                  children: [
                    { type: 'text', text: '<img src=x onerror=alert(1)>' },
                    {
                      type: 'link',
                      fields: { url: 'javascript:alert(1)' },
                      children: [{ type: 'text', text: 'Текст ссылки' }],
                    },
                  ],
                },
                {
                  type: 'upload',
                  relationTo: 'privateMedia',
                  value: { url: 'private-storage-key' },
                },
              ],
            },
          },
        },
      ],
    });
    const html = renderToStaticMarkup(
      await LegalDocument({ locale: 'ru', document: 'community-rules' }),
    );
    expect(html).toContain('&lt;img');
    expect(html).toContain('Текст ссылки');
    for (const unsafe of ['<img', 'href="javascript:', 'private-handler', 'private-storage-key'])
      expect(html).not.toContain(unsafe);
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({ overrideAccess: false, fallbackLocale: false, locale: 'ru' }),
    );
  });

  it('fails closed for an unpublished document', async () => {
    find.mockResolvedValue({ docs: [] });
    await expect(LegalDocument({ locale: 'uk', document: 'community-rules' })).rejects.toThrow();
  });
});

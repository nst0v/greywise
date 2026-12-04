import { describe, expect, it, vi } from 'vitest';

import {
  intentionalReasons,
  localizedTexts,
  mergeEditorialValues,
  textFromValue,
} from './admin-data';
import { withTextChecks } from './admin-fields';
import {
  enforceGlobalTextPublication,
  enforceTextPublication,
  leftoverPaths,
} from './admin-policy';

import type { CollectionBeforeChangeHook, Field, GlobalBeforeChangeHook } from 'payload';

const rich = (text: string) => ({
  root: { type: 'root', children: [{ type: 'paragraph', children: [{ type: 'text', text }] }] },
});
const fields: Field[] = [
  { name: 'title', type: 'text', localized: true },
  { name: 'slug', type: 'text' },
  { name: 'body', type: 'richText', localized: true },
  {
    name: 'seo',
    type: 'group',
    localized: true,
    fields: [{ name: 'description', type: 'textarea' }],
  },
  {
    name: 'layout',
    type: 'blocks',
    localized: true,
    blocks: [{ slug: 'callout', fields: [{ name: 'caption', type: 'text' }] }],
  },
];

describe('admin text check', () => {
  it('keeps independently validated short-link destinations out of prose checks', () => {
    const fields: Field[] = [
      { name: 'localizedTarget', type: 'text', localized: true },
      { name: 'title', type: 'text', localized: true },
    ];
    expect(
      leftoverPaths(fields, { localizedTarget: '/music', title: 'Вечер у сцены' }, 'ru'),
    ).toEqual([]);
    expect(leftoverPaths(fields, { localizedTarget: '/watch', title: 'TODO' }, 'ru')).toEqual([
      'ru.title',
    ]);
    expect(withTextChecks(fields)[0]).not.toHaveProperty('admin.components.afterInput');
  });
  it('ignores Payload-injected row metadata inside inherited localized blocks', () => {
    const sanitizedFields: Field[] = [
      {
        name: 'layout',
        type: 'blocks',
        localized: true,
        blocks: [
          {
            slug: 'callout',
            fields: [
              { name: 'id', type: 'text' },
              { name: 'blockType', type: 'text' },
              { name: 'blockName', type: 'text' },
              { name: 'mediaId', type: 'text' },
              { name: 'caption', type: 'text' },
            ],
          },
        ],
      },
    ];
    const data = {
      layout: [
        {
          id: 'a1b2c3d4e5f6',
          blockType: 'callout',
          blockName: 'quote',
          mediaId: 'asset-id',
          caption: 'Свет после концерта.',
        },
      ],
    };
    expect(localizedTexts(sanitizedFields, data, 'ru')).toEqual([
      { path: 'layout.0.caption', text: 'Свет после концерта.', locale: 'ru' },
    ]);
    expect(leftoverPaths(sanitizedFields, data, 'ru')).toEqual([]);
    const checked = withTextChecks(sanitizedFields)[0];
    if (!checked || checked.type !== 'blocks') throw new Error('Expected blocks field.');
    const block = checked.blocks[0];
    if (!block || typeof block === 'string') throw new Error('Expected inline block definition.');
    expect(
      block.fields
        .slice(0, 4)
        .every((field) => field.type === 'text' && !field.admin?.components?.afterInput),
    ).toBe(true);
    expect(block.fields[4]).toHaveProperty('admin.components.afterInput');
  });
  it('does not inherit a draft status from an untrusted JSON prototype key', () => {
    const incoming: unknown = JSON.parse('{"__proto__":{"_status":"draft"},"title":"TODO"}');
    const values = mergeEditorialValues({}, incoming as Record<string, unknown>);
    expect(values._status).toBeUndefined();
    expect(values.title).toBe('TODO');
  });
  it('covers localized fields, inherited groups, blocks, both locales and Lexical prose', () => {
    expect(
      localizedTexts(
        fields,
        {
          title: { ru: 'Песня', uk: 'Пісня' },
          slug: 'track',
          seo: { description: 'Ночная запись' },
          layout: [{ blockType: 'callout', caption: 'Свет' }],
          body: rich('Остались после концерта.'),
        },
        'ru',
      ),
    ).toEqual([
      { path: 'title', text: 'Песня', locale: 'ru' },
      { path: 'title', text: 'Пісня', locale: 'uk' },
      { path: 'body', text: 'Остались после концерта.', locale: 'ru' },
      { path: 'seo.description', text: 'Ночная запись', locale: 'ru' },
      { path: 'layout.0.caption', text: 'Свет', locale: 'ru' },
    ]);
    expect(
      textFromValue({
        root: {
          children: [
            {
              type: 'link',
              url: 'https://example.invalid/TODO',
              children: [{ type: 'text', text: 'Ссылка' }],
            },
            {
              type: 'block',
              fields: { blockType: 'callout', text: 'Заметка', id: 'REPLACE', url: 'TODO' },
            },
          ],
        },
      }),
    ).toBe('Ссылка\nЗаметка');
  });

  it('registers field feedback recursively while preserving existing components and source fields', () => {
    const source: Field[] = [
      {
        name: 'rows',
        type: 'array',
        fields: [
          {
            name: 'caption',
            type: 'text',
            localized: true,
            admin: { components: { afterInput: ['/Existing'] } },
          },
        ],
      },
      ...fields,
    ];
    const checked = withTextChecks(source);
    const row = checked[0];
    expect(row && row.type === 'array' && row.fields[0]).toMatchObject({
      admin: { components: { afterInput: ['/Existing', '/components/admin/TextCheck#TextCheck'] } },
    });
    const seo = checked.find((field) => 'name' in field && field.name === 'seo');
    expect(seo && seo.type === 'group' && seo.fields[0]).toMatchObject({
      admin: { components: { afterInput: ['/components/admin/TextCheck#TextCheck'] } },
    });
    const block = checked.find((field) => 'name' in field && field.name === 'layout');
    expect(block && block.type === 'blocks' && block.blocks[0]).toMatchObject({
      fields: [
        { admin: { components: { afterInput: ['/components/admin/TextCheck#TextCheck'] } } },
      ],
    });
    expect(source[1]).toEqual(fields[0]);
    expect(fields[0]).not.toHaveProperty('admin');
  });

  it('binds intentional warnings to exact text and validates saved reasons', () => {
    const saved = { text: 'Так задумано.', reasons: { rhythm: 'Отсылка к припеву' } };
    expect(intentionalReasons(saved, 'Так задумано.')).toEqual(saved.reasons);
    expect(intentionalReasons(saved, 'Другой текст.')).toEqual({});
    expect(intentionalReasons({ ...saved, reasons: { rhythm: '' } }, saved.text)).toEqual({});
  });

  const args = (data: Record<string, unknown>, originalDoc?: Record<string, unknown>) =>
    ({
      data,
      originalDoc,
      collection: { slug: 'posts', fields, versions: { drafts: true } },
      req: {
        locale: 'ru',
        user: { id: 8 },
        i18n: { language: 'ru' },
        payload: { findByID: vi.fn().mockResolvedValue({ title: 'Пісня' }) },
      },
    }) as unknown as Parameters<CollectionBeforeChangeHook>[0];

  it('allows drafts but refuses placeholders in published fields and rich text', async () => {
    const hook = enforceTextPublication(fields);
    await expect(hook(args({ title: 'TODO', _status: 'draft' }))).resolves.toMatchObject({
      title: 'TODO',
    });
    await expect(
      hook(args({ title: 'TODO', _status: 'draft' }, { id: 1, _status: 'published' })),
    ).resolves.toMatchObject({ _status: 'draft' });
    await expect(hook(args({ body: rich('REPLACE'), _status: 'published' }))).rejects.toMatchObject(
      { status: 400 },
    );
    await expect(
      hook(args({ title: 'TODO', _status: 'published', singleLanguage: true })),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      hook(args({ title: 'TODO', _status: 'published', status: 'draft' })),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('keeps style advice nonblocking and does not erase the existing access boundary', async () => {
    const hook = enforceTextPublication(fields);
    const input = args({ title: 'Уникальный опыт', _status: 'published' }, { id: 1 });
    await expect(hook(input)).resolves.toMatchObject({ title: 'Уникальный опыт' });
    expect(input.req.payload.findByID).toHaveBeenCalledWith(
      expect.objectContaining({
        locale: 'uk',
        overrideAccess: false,
        user: input.req.user,
      }),
    );
  });

  it('checks a trashed sibling when restoring without bypassing collection access', async () => {
    const hook = enforceTextPublication(fields);
    const input = args(
      { deletedAt: null },
      {
        id: 1,
        title: 'Песня',
        _status: 'published',
        deletedAt: '2040-01-02T12:00:00.000Z',
      },
    );
    await expect(hook(input)).resolves.toMatchObject({ deletedAt: null });
    expect(input.req.payload.findByID).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'posts',
        id: 1,
        locale: 'uk',
        trash: true,
        draft: true,
        overrideAccess: false,
        user: input.req.user,
      }),
    );
  });

  it('checks saved source text when only publication status changes and the sibling locale', async () => {
    const hook = enforceTextPublication(fields);
    await expect(
      hook(args({ _status: 'published' }, { id: 1, title: 'TODO' })),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      hook(
        args(
          { _status: 'published', seo: { title: 'Песня' }, title: undefined },
          { id: 1, title: 'Песня', seo: { description: 'TODO' } },
        ),
      ),
    ).rejects.toMatchObject({ status: 400 });
    const input = args({ _status: 'published', title: 'Песня' }, { id: 1 });
    vi.mocked(input.req.payload.findByID).mockResolvedValue({ title: 'TODO' } as never);
    await expect(hook(input)).rejects.toMatchObject({ status: 400 });
  });

  it('applies the same leftover gate to immediate global writes', () => {
    const hook = enforceGlobalTextPublication(fields);
    const input = {
      data: { title: 'TODO' },
      req: { locale: 'uk', i18n: { language: 'uk' } },
    } as unknown as Parameters<GlobalBeforeChangeHook>[0];
    expect(() => hook(input)).toThrow();
    expect(leftoverPaths(fields, { title: 'В современном мире' }, 'ru')).toEqual([]);
  });
});

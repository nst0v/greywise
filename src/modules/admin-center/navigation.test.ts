import { describe, expect, it } from 'vitest';

import { defineCollection } from '@/modules/schema/collection';

const artist = { id: 8, roles: ['artist'], collection: 'users' };
const moderator = { id: 9, roles: ['moderator'], collection: 'users' };

describe('admin collection menus', () => {
  it('preserves explicitly hidden storage collections for editors', () => {
    const config = defineCollection({ slug: 'analyticsDays', admin: { hidden: true }, fields: [] });
    const hidden = config.admin?.hidden;
    if (typeof hidden !== 'function') throw new Error('Expected composed navigation policy');
    expect(hidden({ user: artist })).toBe(true);
  });
  it('gives editorial lists searchable localized text, bulk restore and locale tabs', () => {
    const config = defineCollection({
      slug: 'news',
      content: true,
      fields: [{ name: 'title', type: 'text', localized: true }],
    });
    expect(config.trash).toBe(true);
    expect(config.admin?.listSearchableFields).toContain('title');
    expect(config.admin?.components?.edit?.beforeDocumentControls).toContain(
      '/components/admin/EditorLocaleTabs#EditorLocaleTabs',
    );
  });
  it('composes custom visibility with the role policy', () => {
    const config = defineCollection({
      slug: 'payments',
      admin: { hidden: ({ user }) => user?.id === 8 },
      fields: [],
    });
    const hidden = config.admin?.hidden;
    if (typeof hidden !== 'function') throw new Error('Expected composed navigation policy');
    expect(hidden({ user: artist })).toBe(true);
    expect(hidden({ user: moderator })).toBe(true);
  });
});

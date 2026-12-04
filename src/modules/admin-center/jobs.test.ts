import { describe, expect, it } from 'vitest';

import { configureJobReview } from './jobs';

import type { PayloadRequest } from 'payload';

const config = configureJobReview({
  defaultJobsCollection: {
    slug: 'payload-jobs',
    fields: [
      { name: 'hasError', type: 'checkbox' },
      { name: 'error', type: 'json', admin: { editorOptions: { lineNumbers: 'off' } } },
    ],
    admin: { hidden: true },
  },
});

describe('read-only failed-job review', () => {
  it.each(['guest', 'fan', 'vip', 'moderator', 'artist', 'admin'])(
    'allows only artist/admin to inspect task payloads as %s',
    async (role) => {
      const req = { user: role === 'guest' ? null : { id: 8, roles: [role] } } as PayloadRequest;
      expect(await config.access?.read?.({ req })).toBe(['artist', 'admin'].includes(role));
      expect(await config.access?.admin?.({ req })).toBe(['artist', 'admin'].includes(role));
      for (const operation of ['create', 'update', 'delete'] as const)
        expect(await config.access?.[operation]?.({ req })).toBe(false);
    },
  );
  it('keeps failure state visible without allowing manual job mutation', () => {
    expect(config.admin?.defaultColumns).toContain('hasError');
    expect(config.fields[0]).toMatchObject({
      label: { ru: 'Остановлено с ошибкой', uk: 'Зупинено через помилку' },
      admin: { readOnly: true },
    });
    expect(config.fields[1]).toMatchObject({
      admin: {
        readOnly: true,
        components: { Field: '/components/admin/JobJsonField#JobJsonField' },
      },
    });
  });
});

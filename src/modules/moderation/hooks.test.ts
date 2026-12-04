import { describe, expect, it } from 'vitest';

import { checkCommunityContent } from './hooks';

async function check(
  data: Record<string, unknown>,
  req: { user: { id: number }; context: Record<string, unknown> },
) {
  return checkCommunityContent({
    data,
    req,
    operation: 'update',
    collection: { slug: 'fanUploads' },
    originalDoc: { caption: 'old' },
  } as unknown as Parameters<typeof checkCommunityContent>[0]);
}
describe('moderation hook lifecycle', () => {
  it('lets members delete their material without requiring a new rules acceptance or changing rejection state', async () => {
    const data = { deletedAt: new Date().toISOString(), caption: '', status: 'rejected' };
    await expect(check(data, { user: { id: 7 }, context: {} })).resolves.toBe(data);
  });
  it('consumes the server-side fast-check receipt on the first write', async () => {
    const req = {
      user: { id: 7 },
      context: { moderationChecked: true },
    };
    await check({ caption: 'checked' }, req);
    expect(req.context.moderationChecked).toBeUndefined();
  });
});

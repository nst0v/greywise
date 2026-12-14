import { describe, expect, it, vi } from 'vitest';

import { blogCourseLegacyId, blogCourseSlug } from './blog-identity';
import { seedBlogCourse } from './seed-blog';

import type { Payload } from 'payload';

function fixture() {
  const db = {
    beginTransaction: vi.fn().mockResolvedValue(17),
    commitTransaction: vi.fn(),
    rollbackTransaction: vi.fn(),
  };
  const find = vi.fn().mockResolvedValue({ totalDocs: 0 });
  const create = vi.fn().mockResolvedValue({ id: 5 });
  const update = vi.fn();
  const payload = { db, find, create, update } as unknown as Payload;
  return { payload, db, find, create, update };
}

describe('local installation of the blog course', () => {
  it('respects a prior draft or archived course even if only the Ukrainian slug matches', async () => {
    const { payload, db, find, create, update } = fixture();
    find.mockResolvedValueOnce({ totalDocs: 0 }).mockResolvedValueOnce({ totalDocs: 1 });
    await seedBlogCourse(payload);
    expect(find).toHaveBeenLastCalledWith(
      expect.objectContaining({
        collection: 'courses',
        locale: 'uk',
        fallbackLocale: false,
        draft: true,
        trash: true,
        where: {
          or: [{ legacyId: { equals: blogCourseLegacyId } }, { slug: { equals: blogCourseSlug } }],
        },
      }),
    );
    expect(db.beginTransaction).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('rolls back the course and media rows when the second translation fails', async () => {
    const { payload, db, update } = fixture();
    update.mockImplementation(({ collection }: { collection: string }) => {
      if (collection === 'courses') throw new Error('translation failed');
    });
    await expect(seedBlogCourse(payload)).rejects.toThrow('translation failed');
    expect(update).toHaveBeenLastCalledWith(
      expect.objectContaining({ collection: 'courses', locale: 'uk', draft: true }),
    );
    expect(db.rollbackTransaction).toHaveBeenCalledWith(17);
    expect(db.commitTransaction).not.toHaveBeenCalled();
  });
});

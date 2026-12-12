import { beforeEach, describe, expect, it, vi } from 'vitest';

import { lexicalText } from '@/testing/factories/content';

const reads = vi.hoisted(() => ({
  find: vi.fn(),
  list: vi.fn(),
  policy: vi.fn(),
  topics: vi.fn(),
}));
vi.mock('@/modules/public-content/service', () => ({
  getContentList: reads.list,
  contentViewer: async () => ({ payload: { find: reads.find }, req: {} }),
}));
vi.mock('@/modules/settings/runtime', () => ({ getSitePolicy: reads.policy }));
vi.mock('@/modules/forum/queries', () => ({ listThreads: reads.topics }));

import { activeTopics, blogOpening, excerpt, postPreviews } from './home';
import { formatSchema, seriesSchema } from './series';

beforeEach(() => {
  vi.resetAllMocks();
  reads.policy.mockResolvedValue({ features: { blog: true, forum: true, vip: true } });
});
describe('blog home', () => {
  it('keeps the first public pin, shows the freshest other posts, and separates VIP teasers', async () => {
    const docs = [5, 1, 7, 9, 8].map((id) => ({
      id,
      description: 'Excerpt',
      minLevel: 0,
      publishedAt: '2026-11-0' + id,
    }));
    const vip = { id: 4, minLevel: 1 };
    reads.list
      .mockResolvedValueOnce({ docs: [vip, ...docs] })
      .mockResolvedValueOnce({ docs: [vip] });
    reads.find.mockResolvedValue({ docs: [{ id: 12 }] });
    const result = await blogOpening('uk');
    expect(result.lead?.id).toBe(5);
    expect(result.posts.map((p) => p.id)).toEqual([9, 8, 7]);
    expect(result.vip).toEqual(vip);
    expect(result.thread).toBe(12);
    expect(reads.find).toHaveBeenCalledWith(
      expect.objectContaining({
        overrideAccess: false,
        where: expect.objectContaining({ linkedId: { equals: 5 }, status: { equals: 'visible' } }),
      }),
    );
  });
  it('does not request disabled services, even with no editorial content', async () => {
    reads.policy.mockResolvedValueOnce({ features: { blog: false } });
    expect((await blogOpening('ru')).posts).toEqual([]);
    expect(reads.list).not.toHaveBeenCalled();
    reads.policy.mockResolvedValueOnce({ features: { blog: true, forum: false, vip: false } });
    reads.list.mockResolvedValueOnce({ docs: [] });
    expect((await blogOpening('ru')).lead).toBeUndefined();
    expect(reads.list).toHaveBeenCalledTimes(1);
    expect(reads.find).not.toHaveBeenCalled();
  });
  it('reads only published non-VIP body previews, in a single request with current permissions', async () => {
    expect((await postPreviews('uk', [])).size).toBe(0);
    reads.find.mockResolvedValue({ docs: [{ id: 2, body: lexicalText('Два горнятка') }] });
    const texts = await postPreviews('uk', [2, 4, 8]);
    expect(texts.get(2)).toContain('Два горнятка');
    expect(reads.find).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        locale: 'uk',
        fallbackLocale: false,
        overrideAccess: false,
        depth: 0,
        limit: 3,
        where: expect.objectContaining({
          _status: { equals: 'published' },
          minLevel: { equals: 0 },
        }),
        select: { body: true },
      }),
    );
    expect(excerpt(undefined)).toBe('');
    expect(excerpt('Два горнятка')).toBe('Два горнятка');
    expect(excerpt('Блог '.repeat(80))).toMatch(/Блог…$/u);
  });
  it('does not turn a staff queue into a public list of active conversations', async () => {
    reads.topics.mockResolvedValue({
      items: [
        { id: 1, moderationStatus: 'hidden' },
        { id: 2, moderationStatus: 'pending' },
        { id: 3, moderationStatus: 'visible' },
      ],
    });
    expect(await activeTopics('ru')).toEqual([{ id: 3, moderationStatus: 'visible' }]);
  });
  it('treats a named series and format as distinct filters', () => {
    expect(seriesSchema.safeParse('stories').success).toBe(true);
    expect(formatSchema.safeParse('stories').success).toBe(false);
    expect(seriesSchema.safeParse(['fans']).success).toBe(false);
    expect(formatSchema.safeParse('photo').success).toBe(true);
  });
});

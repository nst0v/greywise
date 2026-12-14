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
  it('keeps the public pin apart from the latest posts and the VIP teaser', async () => {
    const lead = { id: 5, description: 'Excerpt', minLevel: 0, pinned: true };
    const vip = { id: 4, minLevel: 1, pinned: true };
    const recent = [9, 8, 7].map((id) => ({ id, minLevel: 0 }));
    reads.list
      .mockResolvedValueOnce({ docs: [vip, lead] })
      .mockResolvedValueOnce({ docs: [recent[0], lead, ...recent.slice(1)] })
      .mockResolvedValueOnce({ docs: [vip] });
    const result = await blogOpening('uk');
    expect(result.lead).toEqual(lead);
    expect(result.posts).toEqual(recent);
    expect(result.vip).toEqual(vip);
    expect(reads.find).not.toHaveBeenCalled();
  });
  it('uses the latest public photo and a localized preview when no pin is visible', async () => {
    reads.policy.mockResolvedValue({ features: { blog: true, forum: false, vip: false } });
    const cover = { src: '/api/media/file/note.webp', alt: 'Вікно' };
    const lead = { id: 8, minLevel: 0, description: '  ', cover, format: 'personal' };
    reads.list.mockResolvedValueOnce({ docs: [] }).mockResolvedValueOnce({
      docs: [{ id: 20, minLevel: 1 }, lead, { id: 3, minLevel: 0 }],
    });
    reads.find.mockResolvedValue({ docs: [{ id: 8, body: lexicalText('За вікном') }] });
    const result = await blogOpening('uk');
    expect(result.lead).toMatchObject({ id: 8, cover, description: 'За вікном' });
    expect(result.posts.map((post) => post.id)).toEqual([3]);
    expect(reads.find).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        locale: 'uk',
        overrideAccess: false,
        where: expect.objectContaining({ id: { in: [8] } }),
      }),
    );
    expect(reads.list).toHaveBeenCalledTimes(2);
  });
  it.each([
    [720, 1280, 'portrait'],
    [960, 960, 'square'],
    [1320, 990, 'landscape'],
    [undefined, undefined, 'landscape'],
  ])('frames the cover by its dimensions (%s × %s)', async (width, height, shape) => {
    const post = { id: 8, minLevel: 0, description: 'Вид с балкона', cover: { width, height } };
    reads.list.mockResolvedValueOnce({ docs: [] }).mockResolvedValueOnce({ docs: [post] });
    const result = await blogOpening('ru');
    expect(result.lead?.photoShape).toBe(shape);
    expect(result.posts).toHaveLength(0);
  });
  it('does not request disabled services, even with no editorial content', async () => {
    reads.policy.mockResolvedValueOnce({ features: { blog: false } });
    expect((await blogOpening('ru')).posts).toEqual([]);
    expect(reads.list).not.toHaveBeenCalled();
    reads.policy.mockResolvedValueOnce({ features: { blog: true, forum: false, vip: false } });
    reads.list.mockResolvedValue({ docs: [] });
    expect((await blogOpening('ru')).lead).toBeUndefined();
    expect(reads.list).toHaveBeenCalledTimes(2);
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

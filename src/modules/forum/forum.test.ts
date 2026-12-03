import { describe, expect, it, vi } from 'vitest';

import { authorizeForumThread } from './authorize';
import { forumLexicalBody, renderForumMarkdown, sanitizeForumHtml } from './markdown';
import { ModerationPipeline } from './moderation';
import {
  canDeleteForumPost,
  canEditForumPost,
  canModerateForum,
  canPinForum,
  canPostOfficially,
  canReadForumCategory,
  canWriteForum,
  forumPostingLimits,
} from './policy';
import { replyPlacement } from './posts';
import { forumActionSchemas } from './schemas';

import type { PostsForum } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

const now = Date.parse('2026-12-03T12:00:00Z');
const roles = ['guest', 'fan', 'vip', 'moderator', 'artist', 'admin'] as const;
const post = { author: 7, createdAt: new Date(now - 60_000).toISOString() };
const userFor = (role: (typeof roles)[number]) =>
  role === 'guest' ? null : { id: 7, roles: [role] };
describe('forum permission matrix', () => {
  it.each(roles)('%s follows the capability matrix', (role) => {
    const user = userFor(role);
    expect(canWriteForum(user, now)).toBe(role !== 'guest');
    expect(canEditForumPost(user, post, now)).toBe(role !== 'guest');
    expect(canEditForumPost(user, { ...post, author: 8 }, now)).toBe(role === 'admin');
    expect(canDeleteForumPost(user, { ...post, author: 8 })).toBe(
      ['moderator', 'admin'].includes(role),
    );
    expect(canModerateForum(user)).toBe(['moderator', 'admin'].includes(role));
    expect(canPinForum(user)).toBe(['moderator', 'artist', 'admin'].includes(role));
    expect(canPostOfficially(user)).toBe(['artist', 'admin'].includes(role));
    expect(canReadForumCategory({}, { level: 0, adult: false })).toBe(true);
    expect(canReadForumCategory({ isVipOnly: true }, { level: 0, adult: true })).toBe(false);
    expect(
      canReadForumCategory(
        { isVipOnly: true },
        {
          level: role === 'vip' ? 1 : 0,
          adult: true,
          staff: ['moderator', 'artist', 'admin'].includes(role),
        },
      ),
    ).toBe(['vip', 'moderator', 'artist', 'admin'].includes(role));
  });
  it('requires current entitlement and separate adult confirmation', () => {
    expect(canReadForumCategory({ isVipOnly: true }, { level: 1, adult: false })).toBe(true);
    expect(
      canReadForumCategory({ isVipOnly: true, isAdult: true }, { level: 1, adult: false }),
    ).toBe(false);
    expect(
      canReadForumCategory(
        { isVipOnly: true, isAdult: true, minLevel: 2 },
        { level: 1, adult: true },
      ),
    ).toBe(false);
  });
  it('enforces the edit deadline, ownership and account restrictions', () => {
    const fan = userFor('fan');
    expect(canEditForumPost(fan, post, now + 14 * 60_000)).toBe(true);
    expect(canEditForumPost(fan, post, now + 14 * 60_000 + 1)).toBe(false);
    expect(
      canEditForumPost(fan, { ...post, createdAt: new Date(now + 1).toISOString() }, now),
    ).toBe(false);
    expect(canEditForumPost(fan, { ...post, deletedAt: new Date(now).toISOString() }, now)).toBe(
      false,
    );
    expect(
      canWriteForum({ id: 7, roles: ['fan'], bannedAt: new Date(now).toISOString() }, now),
    ).toBe(false);
    expect(
      canWriteForum({ id: 7, roles: ['fan'], deletedAt: new Date(now).toISOString() }, now),
    ).toBe(false);
    expect(
      canWriteForum({ id: 7, roles: ['fan'], anonymizedAt: new Date(now).toISOString() }, now),
    ).toBe(false);
    expect(
      canWriteForum({ id: 7, roles: ['fan'], mutedUntil: new Date(now + 1).toISOString() }, now),
    ).toBe(false);
    expect(
      canWriteForum({ id: 7, roles: ['fan'], mutedUntil: new Date(now).toISOString() }, now),
    ).toBe(true);
  });
  it('uses stricter limits during the first 24 hours including invalid dates', () => {
    expect(forumPostingLimits(new Date(now - 86_400_000).toISOString(), now)).toEqual({
      minute: 5,
      hour: 30,
    });
    expect(forumPostingLimits(new Date(now - 86_399_999).toISOString(), now)).toEqual({
      minute: 2,
      hour: 10,
    });
    expect(forumPostingLimits('invalid', now)).toEqual({ minute: 2, hour: 10 });
  });
});
describe('forum trust boundaries', () => {
  it('validates length, ownership selectors and a maximum of four distinct attachments', () => {
    const input = {
      category: 1,
      title: 'Поговорим о песне',
      body: 'Слышу знакомые слова',
      language: 'ru',
    };
    expect(forumActionSchemas.createThread.safeParse(input).success).toBe(true);
    expect(forumActionSchemas.createThread.safeParse({ ...input, author: 2 }).success).toBe(false);
    expect(forumActionSchemas.createThread.safeParse({ ...input, isOfficial: true }).success).toBe(
      false,
    );
    expect(
      forumActionSchemas.createThread.safeParse({ ...input, images: [1, 2, 3, 4, 5] }).success,
    ).toBe(false);
    expect(forumActionSchemas.createThread.safeParse({ ...input, images: [1, 1] }).success).toBe(
      false,
    );
    expect(forumActionSchemas.reply.safeParse({ thread: 1, body: 'x'.repeat(5001) }).success).toBe(
      false,
    );
    expect(forumActionSchemas.reply.safeParse({ thread: 1, body: ' ' }).success).toBe(false);
    expect(
      forumActionSchemas.edit.safeParse({ thread: 1, post: 2, body: 'Изменено' }).success,
    ).toBe(false);
    expect(forumActionSchemas.delete.safeParse({}).success).toBe(false);
    expect(
      forumActionSchemas.reaction.safeParse({
        collection: 'posts',
        id: 1,
        type: 'heart',
        active: true,
      }).success,
    ).toBe(false);
  });
  it('renders only the explicit markdown allowlist with safe external links', () => {
    const html = renderForumMarkdown(
      '**Сильно** и *тихо*\n\n> Мой ответ\n\n||секрет|| [слушать](https://example.com/song?a=1&b=2)',
    );
    expect(renderForumMarkdown('')).toBe('');
    expect(renderForumMarkdown('   ')).toBe('');
    expect(html).toContain('<strong>Сильно</strong>');
    expect(html).toContain('<em>тихо</em>');
    expect(html).toContain('<blockquote>');
    expect(html).toContain('<span class="forum-spoiler" tabindex="0">секрет</span>');
    expect(html).toContain('rel="nofollow noopener ugc"');
    expect(html).toContain('https://example.com/song?a=1&amp;b=2');
    expect(
      renderForumMarkdown('<img src=x onerror=alert(1)> [x](javascript:alert(1))'),
    ).not.toContain('<img');
    expect(renderForumMarkdown('[x](data:text/html,test)')).not.toContain('href=');
    expect(renderForumMarkdown('[x](//example.com)')).not.toContain('href=');
    expect(renderForumMarkdown('[x](https://evil@example.com)')).not.toContain('href=');
  });
  it('sanitizes independently supplied HTML, including SVG and event handlers', () => {
    expect(
      sanitizeForumHtml(
        '<script>alert(1)</script><svg><script>alert(2)</script></svg><p onclick="bad()">Текст<img src="x"></p><a href="javascript:bad()">x</a>',
      ),
    ).toBe('<p>Текст</p><span>x</span>');
    expect(sanitizeForumHtml('<strong style="color:red">x</strong>')).toBe('<strong>x</strong>');
    expect(
      sanitizeForumHtml('<a href="https://example.com" rel="opener" onclick="bad()">x</a>'),
    ).toContain('rel="nofollow noopener ugc"');
  });
  it('attaches deeper replies at depth three with a quote and source reference', () => {
    const body = forumLexicalBody('Слова из ветки');
    const parent = { id: 9, depth: 2, parent: 8, body, markdown: 'Слова из ветки' } as Pick<
      PostsForum,
      'id' | 'depth' | 'parent' | 'body' | 'markdown'
    >;
    expect(replyPlacement(parent)).toEqual({ parent: 9, depth: 3 });
    expect(replyPlacement({ ...parent, depth: 3 })).toEqual({
      parent: 8,
      depth: 3,
      quote: 'Слова из ветки',
      quotedPost: 9,
    });
  });
});
describe('ModerationPipeline hook', () => {
  const context = (filters: Record<string, unknown>[]) => ({
    payload: {
      find: vi.fn().mockResolvedValue({ docs: filters, hasNextPage: false }),
    } as unknown as Payload,
    req: {} as PayloadRequest,
  });
  const input = {
    body: 'Поговорим о песне',
    language: 'ru' as const,
    author: { shadowBannedAt: null },
  };
  it('publishes ordinary replies and queues shadow-banned replies', async () => {
    await expect(ModerationPipeline.check(input, context([]))).resolves.toEqual({
      status: 'visible',
    });
    await expect(
      ModerationPipeline.check(
        { ...input, author: { shadowBannedAt: new Date(now).toISOString() } },
        context([]),
      ),
    ).resolves.toEqual({ status: 'pending' });
  });
  it('blocks exact prohibited words, queues review phrases and avoids unsafe regex execution', async () => {
    await expect(
      ModerationPipeline.check(
        input,
        context([{ pattern: 'песне', kind: 'word', severity: 'block' }]),
      ),
    ).rejects.toMatchObject({ code: 'forbidden' });
    await expect(
      ModerationPipeline.check(
        input,
        context([{ pattern: 'о песне', kind: 'phrase', severity: 'review' }]),
      ),
    ).resolves.toEqual({ status: 'pending' });
    await expect(
      ModerationPipeline.check(
        input,
        context([{ pattern: '(a+)+$', kind: 'regex', severity: 'block' }]),
      ),
    ).resolves.toEqual({ status: 'pending' });
    await expect(
      ModerationPipeline.check(
        input,
        context([{ pattern: 'пес', kind: 'word', severity: 'block' }]),
      ),
    ).resolves.toEqual({ status: 'visible' });
  });
});

describe('forum linked track authorization', () => {
  it('rechecks the album with viewer access before exposing a linked track thread', async () => {
    const findByID = vi
      .fn()
      .mockResolvedValueOnce({ id: 1, linkedCollection: 'tracks', linkedId: 2 })
      .mockResolvedValueOnce({ id: 2, _status: 'published', album: 3 })
      .mockResolvedValueOnce({ id: 3, _status: 'published', isPublished: true });
    const payload = { findByID } as unknown as Payload;
    await expect(
      authorizeForumThread(payload, {} as PayloadRequest, 1, 'ru'),
    ).resolves.toMatchObject({ id: 1 });
    expect(findByID).toHaveBeenLastCalledWith(
      expect.objectContaining({ collection: 'albums', id: 3, overrideAccess: false, depth: 0 }),
    );
  });
  it('refuses a published track whose album is hidden', async () => {
    const findByID = vi
      .fn()
      .mockResolvedValueOnce({ id: 1, linkedCollection: 'tracks', linkedId: 2 })
      .mockResolvedValueOnce({ id: 2, _status: 'published', album: 3 })
      .mockResolvedValueOnce({ id: 3, _status: 'published', isPublished: false });
    await expect(
      authorizeForumThread({ findByID } as unknown as Payload, {} as PayloadRequest, 1, 'ru'),
    ).rejects.toMatchObject({ status: 404 });
  });
});

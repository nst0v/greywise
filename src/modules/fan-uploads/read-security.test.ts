import sharp from 'sharp';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ruThreads } from '@/modules/demo/forum.ru';
import { moreThreads } from '@/modules/demo/more-threads.ru';
import { fanIdentity } from '@/modules/demo/personas';

const mocks = vi.hoisted(() => ({
  client: vi.fn(),
  enabled: vi.fn(),
  cities: vi.fn(),
  votes: vi.fn(),
}));
vi.mock('@/lib/payload', () => ({ getPayloadClient: mocks.client }));
vi.mock('@/config/features', () => ({ isEnabled: mocks.enabled }));
vi.mock('@/modules/fan-creations/map', () => ({ listFanCities: mocks.cities }));
vi.mock('@/modules/fan-creations/contests', () => ({ contestVoteCounts: mocks.votes }));
vi.mock('payload', () => ({
  createLocalReq: async (input: { user?: unknown; req?: object }, payload: unknown) => ({
    ...input.req,
    user: input.user,
    payload,
  }),
}));

import { fanUploadDto, getFanContext, readFanUpload, runFanRead } from './read';

import type { FanUpload } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

type Row = Record<string, unknown> & { id: number };
let user: Row | undefined;
let docs: Row[];
let detail: Row;
const headers = new Headers();
const base = (extra: Record<string, unknown> = {}): Row => ({
  id: 8,
  author: 7,
  kind: 'image',
  source: 'upload',
  status: 'approved',
  processingStatus: 'ready',
  createdAt: '2026-12-01T10:00:00Z',
  caption: 'Paper',
  ...extra,
});
const find = vi.fn(async ({ collection }: { collection: string }) => ({
  docs:
    collection === 'fanUploads'
      ? docs
      : collection === 'users'
        ? [{ id: 7, nickname: 'reader', email: 'private-email' }]
        : collection === 'reactions' || collection === 'favorites'
          ? [{ targetId: 8 }]
          : [{ id: 12, title: 'Choice', privateKey: 'secret' }],
  hasNextPage: false,
}));
const byId = vi.fn(async ({ collection }: { collection: string }) =>
  collection === 'fanUploads' ? detail : { id: 7, nickname: 'reader', email: 'private-email' },
);
const payload = { find, findByID: byId, auth: vi.fn(async () => ({ user })) } as unknown as Payload;
beforeEach(() => {
  vi.clearAllMocks();
  user = undefined;
  docs = [];
  detail = base();
  mocks.client.mockResolvedValue(payload);
  mocks.enabled.mockReturnValue(true);
  mocks.cities.mockResolvedValue([{ id: 'kyiv' }]);
  mocks.votes.mockResolvedValue([{ id: 8, votes: 4 }]);
});
async function list(input: unknown = {}, action = 'list') {
  const result = await runFanRead(action, input, headers);
  if (!('items' in result) || !result.items) throw new Error('Expected list result');
  return result;
}

describe('fan media public projection', () => {
  it('uses the five portrait covers for both editions of the fictional videos', async () => {
    const covers = new Set<string>();
    for (const [actor, current, previous] of [
      [0, ruThreads[0][1], 'Можно просто побыть рядом'],
      [69, moreThreads[15][1], 'Какой набросок хочется разобрать подробнее?'],
      [68, moreThreads[14][1], 'Что вас сегодня рассмешило?'],
      [67, ruThreads[23][1], 'Бумажная открытка добралась до итогов'],
      [66, ruThreads[22][1], 'Какой вопрос вы бы оставили к разбору?'],
    ] as const) {
      const read = (caption: string) =>
        fanUploadDto(
          base({ demo: true, kind: 'video', caption }) as unknown as FanUpload,
          fanIdentity(actor).nickname,
        );
      const item = read(current);
      expect(item.posterUrl).toEqual(read(previous).posterUrl);
      expect(item.videoUrl).toContain('variant=video');
      expect(item.posterAlt?.uk).not.toMatch(/[ыэъё]/iu);
      expect(item.posterAlt?.ru).not.toEqual(item.posterAlt?.uk);
      if (!item.posterUrl) throw new Error('Missing cover');
      if (actor === 0) expect(item.posterAlt?.ru).toContain('Эйфелева башня');
      covers.add(item.posterUrl);
      const info = await sharp(`public${item.posterUrl}`).metadata();
      expect(info).toMatchObject({ format: 'webp', width: 576, height: 1024 });
    }
    expect(covers.size).toBe(5);
  });
  it('preserves real, edited and nonpublic uploads even when a handle matches', () => {
    const video = { demo: true, kind: 'video', caption: ruThreads[0][1] };
    for (const edits of [
      { demo: false },
      { caption: 'Edited' },
      { status: 'pending' },
      { kind: 'image' },
      { processingStatus: 'queued' },
      { externalUrl: 'https://youtu.be/example' },
    ]) {
      const item = fanUploadDto(
        base({ ...video, ...edits }) as unknown as FanUpload,
        fanIdentity(0).nickname,
      );
      expect(item.caption).toBe(edits.caption ?? video.caption);
      expect(item.posterAlt).toBeUndefined();
      if (item.posterUrl) expect(item.posterUrl).toContain('variant=poster');
    }
    const item = fanUploadDto(base(video) as unknown as FanUpload, 'someone.else');
    expect(item.posterUrl).toContain('variant=poster');
  });
  it('keeps processing keys, scan details, author PII and rejection reasons private for guests', () => {
    const source = base({
      email: 'secret',
      originalKey: 'private-original',
      processedKey: 'private-processed',
      rejectedReason: 'private-reason',
      scanStatus: 'private-scan',
      cityOptIn: true,
      city: 'small-city',
    });
    const dto = fanUploadDto(source as unknown as FanUpload, 'reader');
    for (const secret of [
      'secret',
      'private-original',
      'private-processed',
      'private-reason',
      'private-scan',
      'small-city',
    ])
      expect(JSON.stringify(dto)).not.toContain(secret);
    expect(dto).toMatchObject({
      owned: false,
      originalUrl: null,
      rejectedReason: null,
      city: null,
      imageUrl: expect.stringContaining('variant=800'),
    });
  });
  it('allows an owner to see their rejection and original while respecting city opt-out', () => {
    const source = base({
      originalKey: 'private-original',
      rejectedReason: 'Please revise',
      cityOptIn: false,
      city: 'kyiv',
    });
    expect(
      fanUploadDto(source as unknown as FanUpload, 'reader', 7, ['kyiv'], true, true),
    ).toMatchObject({
      owned: true,
      rejectedReason: 'Please revise',
      originalUrl: expect.stringContaining('variant=original'),
      city: null,
      liked: true,
      favorited: true,
    });
    expect(
      fanUploadDto({ ...source, cityOptIn: true } as unknown as FanUpload, 'reader', 7).city,
    ).toBe('kyiv');
    expect(
      fanUploadDto({ ...source, cityOptIn: true } as unknown as FanUpload, 'reader', 9, ['kyiv'])
        .city,
    ).toBe('kyiv');
  });
  it.each(['pending', 'failed'])(
    'never creates playback or original links before processing is ready: %s',
    (processingStatus) => {
      const dto = fanUploadDto(
        base({ kind: 'video', processingStatus, originalKey: 'private' }) as unknown as FanUpload,
        'reader',
        7,
      );
      expect([dto.imageUrl, dto.posterUrl, dto.videoUrl, dto.originalUrl]).toEqual([
        null,
        null,
        null,
        null,
      ]);
    },
  );
  it('distinguishes locally processed videos, external embeds and text works without exposing file keys', () => {
    const local = fanUploadDto(
      base({
        kind: 'video',
        author: { id: 7 },
        artistReply: { id: 25 },
        contest: { id: 4 },
      }) as unknown as FanUpload,
      'reader',
    );
    expect(local).toMatchObject({
      imageUrl: null,
      posterUrl: expect.stringContaining('variant=poster'),
      videoUrl: expect.stringContaining('variant=video'),
      artistReplyUrl: '/api/media/video/25',
      contest: 4,
    });
    const external = fanUploadDto(
      base({ kind: 'video', externalUrl: 'https://youtu.be/example' }) as unknown as FanUpload,
      'reader',
    );
    expect([external.posterUrl, external.videoUrl]).toEqual([null, null]);
    expect(
      fanUploadDto(
        base({
          kind: 'text',
          caption: null,
          textBody: null,
          cityOptIn: true,
          city: null,
        }) as unknown as FanUpload,
        '',
        7,
      ),
    ).toMatchObject({
      caption: '',
      textBody: '',
      city: null,
      imageUrl: null,
      likesCount: 0,
      viewsCount: 0,
      blurhash: null,
      contest: null,
      isFanVideoOfTheWeek: false,
    });
  });
});

describe('fan read authorization and pagination', () => {
  it('enforces the feature ceiling before initializing the database', async () => {
    mocks.enabled.mockReturnValue(false);
    await expect(getFanContext(headers)).rejects.toMatchObject({ status: 404 });
    expect(mocks.client).not.toHaveBeenCalled();
  });
  it.each(['bannedAt', 'deletedAt', 'anonymizedAt'])(
    'removes %s identities from the read context',
    async (field) => {
      user = { id: 7, roles: ['fan'], [field]: '2026-12-01' };
      expect((await getFanContext(headers)).req.user).toBeUndefined();
    },
  );
  it.each([
    ['guest', 0, 'pending', false],
    ['fan', 9, 'pending', false],
    ['fan', 7, 'pending', true],
    ['moderator', 9, 'pending', true],
    ['artist', 9, 'rejected', true],
    ['admin', 9, 'rejected', true],
    ['guest', 0, 'approved', true],
  ] as const)('checks pending records for %s/%s/%s', async (role, id, status, allowed) => {
    detail = base({ status });
    const req = {
      user: role === 'guest' ? undefined : { id, roles: [role] },
    } as unknown as PayloadRequest;
    if (allowed) expect(await readFanUpload(payload, req, 8)).toBe(detail);
    else await expect(readFanUpload(payload, req, 8)).rejects.toMatchObject({ status: 404 });
    expect(byId).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'fanUploads', overrideAccess: false, depth: 0 }),
    );
  });
  it('requires a current identity for mine and rejects unknown actions and malformed inputs', async () => {
    await expect(runFanRead('mine', {}, headers)).rejects.toMatchObject({ status: 401 });
    await expect(runFanRead('unknown', {}, headers)).rejects.toMatchObject({ status: 404 });
    for (const [action, input] of [
      ['detail', { id: 0 }],
      ['options', { locale: 'ua' }],
      ['options', { page: 0 }],
      ['list', { tab: 'private' }],
      ['list', { cursor: 'forged' }],
    ] as const)
      await expect(runFanRead(action, input, headers)).rejects.toMatchObject({ status: 400 });
    expect(find).not.toHaveBeenCalled();
  });
  it('returns only published option projections and paginates choices', async () => {
    find.mockResolvedValueOnce({
      docs: [{ id: 1, title: 'Event', privateKey: 'secret' }],
      hasNextPage: true,
    });
    const result = await runFanRead('options', { locale: 'uk', page: 2 }, headers);
    expect(result).toMatchObject({
      choices: {
        linkedEvent: [{ id: 1, title: 'Event' }],
        linkedTrack: [{ id: 12, title: 'Choice' }],
        contest: [{ id: 12, title: 'Choice' }],
      },
      nextPage: 3,
    });
    expect(JSON.stringify(result)).not.toContain('secret');
    for (const [options] of find.mock.calls)
      expect(options).toMatchObject({
        overrideAccess: false,
        depth: 0,
        limit: 30,
        page: 2,
        locale: 'uk',
        where: { _status: { equals: 'published' } },
      });
    expect(await runFanRead('options', {}, headers)).toMatchObject({ nextPage: null });
  });
  it('projects detail and member reaction state without copying the author document', async () => {
    user = { id: 7, nickname: 'owner', roles: ['fan'] };
    const result = await runFanRead('detail', { id: 8 }, headers);
    expect(result).toMatchObject({
      item: { id: 8, owned: true, liked: true, favorited: true, author: { nickname: 'reader' } },
    });
    expect(JSON.stringify(result)).not.toContain('private-email');
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'favorites',
        overrideAccess: false,
        where: expect.objectContaining({ user: { equals: 7 }, targetId: { in: [8] } }),
      }),
    );
  });
  it('returns guest-safe empty feeds and refuses enumeration of a city below the privacy threshold', async () => {
    expect(await list()).toMatchObject({ items: [], nextCursor: null, viewer: null });
    find.mockClear();
    expect(await list({ city: 'small-city' })).toEqual({
      items: [],
      nextCursor: null,
      viewer: null,
    });
    expect(find).not.toHaveBeenCalled();
  });
  it('keeps mine owner-scoped while public lists require approved, processed, nonadult records', async () => {
    user = { id: 7, nickname: 'owner', roles: ['fan'] };
    docs = [base()];
    expect(await list({}, 'mine')).toMatchObject({
      viewer: { id: 7, nickname: 'owner', moderator: false },
    });
    expect(find.mock.calls[0]?.[0]).toMatchObject({
      collection: 'fanUploads',
      overrideAccess: false,
      where: { and: [{ author: { equals: 7 } }] },
    });
    find.mockClear();
    await list({ city: 'kyiv', tag: 'paper', fanCam: 'true', contest: 3, tab: 'text' });
    expect(find.mock.calls[0]?.[0]).toMatchObject({
      where: {
        and: expect.arrayContaining([
          { status: { equals: 'approved' } },
          { processingStatus: { equals: 'ready' } },
          { isAdult: { not_equals: true } },
          { source: { equals: 'fanCam' } },
          { contest: { equals: 3 } },
          { cityOptIn: { equals: true } },
          { tags: { contains: 'paper' } },
          { kind: { equals: 'text' } },
        ]),
      },
    });
  });
  it.each(['art', 'concerts', 'edits'])(
    'filters the %s community tab without changing access',
    async (tab) => {
      await list({ tab });
      expect(find.mock.calls[0]?.[0]).toMatchObject({
        where: {
          and: expect.arrayContaining([
            { tags: { contains: tab } },
            { status: { equals: 'approved' } },
          ]),
        },
      });
    },
  );
  it.each(['popular', 'new'])(
    'issues a scoped cursor for %s and accepts the next page without repeating the boundary',
    async (tab) => {
      docs = Array.from({ length: 19 }, (_, index) =>
        base({ id: 100 - index, likesCount: index === 17 ? null : 30 - index }),
      );
      const first = await list({ tab });
      expect(first.items).toHaveLength(18);
      expect(first.nextCursor).toBeTypeOf('string');
      find.mockClear();
      await list({ tab, cursor: first.nextCursor });
      expect(find.mock.calls[0]?.[0]).toMatchObject({
        limit: 19,
        pagination: false,
        where: {
          and: expect.arrayContaining([
            tab === 'new'
              ? { id: { less_than: 83 } }
              : expect.objectContaining({ or: expect.any(Array) }),
          ]),
        },
      });
      await expect(
        list({ tab: tab === 'new' ? 'popular' : 'new', cursor: first.nextCursor }),
      ).rejects.toMatchObject({ status: 400 });
    },
  );
  it.each([true, false])(
    'keeps weekly pinned video pagination stable after pinned=%s',
    async (pinned) => {
      user = { id: 7, nickname: 'mod', roles: ['moderator'] };
      docs = Array.from({ length: 19 }, (_, index) =>
        base({ id: 100 - index, kind: 'video', isFanVideoOfTheWeek: pinned }),
      );
      const first = await list({ videos: 'true' });
      expect(first.viewer?.moderator).toBe(true);
      const forged = JSON.parse(
        Buffer.from(first.nextCursor ?? '', 'base64url').toString('utf8'),
      ) as { scope: string; values: unknown[] };
      forged.values[0] = 'invalid pinned flag';
      await expect(
        list({ videos: 'true', cursor: Buffer.from(JSON.stringify(forged)).toString('base64url') }),
      ).rejects.toMatchObject({ status: 400 });
      find.mockClear();
      await list({ videos: 'true', cursor: first.nextCursor });
      expect(find.mock.calls[0]?.[0]).toMatchObject({
        sort: ['-isFanVideoOfTheWeek', '-id'],
        where: {
          and: expect.arrayContaining([
            pinned
              ? { or: expect.any(Array) }
              : { and: [{ isFanVideoOfTheWeek: { not_equals: true } }, { id: { less_than: 83 } }] },
          ]),
        },
      });
    },
  );
  it('returns contest totals as a narrow projection and defaults absent votes to zero', async () => {
    docs = [base(), base({ id: 9, author: null })];
    const result = await list({ contest: 3 });
    expect(result.items.map((item) => item.votesCount)).toEqual([4, 0]);
    expect(result.items[1]?.author.nickname).toBe('');
    expect(mocks.votes).toHaveBeenCalledWith(3, headers);
  });
});

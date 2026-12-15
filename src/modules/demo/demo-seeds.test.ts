import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const io = vi.hoisted(() => ({
  mkdir: vi.fn(async () => undefined),
  writeFile: vi.fn(async (_path: string, _text: string, _options: { mode: number }) => undefined),
  send: vi.fn(async (_command: { input: Record<string, unknown> }) => ({})),
  uri: 'postgres://unit.invalid/greywiese_verify',
}));
vi.mock('node:fs/promises', () => ({ mkdir: io.mkdir, writeFile: io.writeFile }));
vi.mock('@/lib/env', () => ({
  env: {
    get DATABASE_URI() {
      return io.uri;
    },
    S3_BUCKET_PRIVATE: 'fixture-private',
  },
}));
vi.mock('@/lib/s3', () => ({ getStorage: () => ({ send: io.send }) }));
vi.mock('./assets', () => ({
  readDemoPhoto: async () => Buffer.from('own-raster-fixture'),
  placeholderVideo: async () => Buffer.from('own-motion-fixture'),
  silentAudio: () => Buffer.from('own-silence-fixture'),
  uploadFile: (data: Buffer, name: string, mimetype: string) => ({
    data,
    name,
    mimetype,
    size: data.length,
  }),
}));

import { fanCities } from '@/modules/fan-creations/cities';
import { forumCategories } from '@/modules/forum/seed';
import { auditText, isLeftoverFinding } from '@/modules/text-audit/rules';

import { richText } from './channel-posts';
import { seedAccounts } from './seed-accounts';
import { demoThreads, seedCommunity } from './seed-community';
import { seedContent } from './seed-content';
import { demoContext, demoWriter } from './writer';

import type { Locale } from '@/i18n/config';
import type { CollectionSlug, File, Payload } from 'payload';

type Data = Record<string, unknown>;
type RecordEntry = {
  id: number;
  collection: CollectionSlug;
  data: Data;
  locales: Partial<Record<Locale, Data>>;
};
type Write = {
  collection: CollectionSlug;
  data: Data;
  context: Data;
  id?: number;
  locale?: Locale;
  file?: File;
  disableVerificationEmail?: boolean;
};
const now = Date.parse('2040-06-14T12:00:00Z');
const batch = 'unit-reserved';
const records = (value: unknown) => z.array(z.record(z.string(), z.unknown())).parse(value);
const editorial = new Set([
  'albums',
  'tracks',
  'videos',
  'galleryAlbums',
  'galleryItems',
  'events',
  'faqs',
  'reels',
  'courses',
  'postCategories',
  'posts',
  'news',
  'productCategories',
  'products',
  'pages',
]);
const initialPlans = () =>
  ['fan', 'star', 'legend'].map((code, index) => ({
    id: 9000 + index,
    code,
    isActive: true,
    level: index + 1,
    prices: [
      { currency: 'EUR', interval: 'month', amount: 199 * (index + 1) },
      { currency: 'RUB', interval: 'month', amount: 19900 * (index + 1) },
      { currency: 'UAH', interval: 'month', amount: 9900 * (index + 1) },
    ],
  }));
function fixture(
  options: {
    legal?: 'none' | 'rules' | 'pd';
    plans?: ReturnType<typeof initialPlans>;
    home?: boolean;
    categories?: boolean;
  } = {},
) {
  const ledger: RecordEntry[] = [];
  const contexts: Data[] = [];
  const assets: File[] = [];
  const events: string[] = [];
  let sequence = 100;
  const recordWrite = (input: Write) => {
    expect(input.context).toMatchObject(demoContext);
    expect(input.context).not.toHaveProperty('_payloadCloudStorage');
    contexts.push(input.context);
    input.context._payloadCloudStorage = { privateTransientValue: true };
    if (input.file) assets.push(input.file);
  };
  const create = vi.fn(async (input: Write) => {
    recordWrite(input);
    expect(input.disableVerificationEmail).toBe(true);
    expect(input.data.demo).toBe(true);
    const data = { ...input.data, createdAt: input.data.createdAt ?? new Date(now).toISOString() };
    const record = {
      id: ++sequence,
      collection: input.collection,
      data,
      locales: { ru: { ...data } },
    };
    ledger.push(record);
    events.push(`create:${input.collection}:${record.id}`);
    const result = { ...data, id: record.id };
    Reflect.deleteProperty(result, 'password');
    return result;
  });
  const update = vi.fn(async (input: Write) => {
    recordWrite(input);
    const row = ledger.find((entry) => entry.id === input.id);
    if (!row) throw new Error('Unowned record update');
    if (input.locale) row.locales[input.locale] = { ...row.locales[input.locale], ...input.data };
    else Object.assign(row.data, input.data);
    return { ...row.data, id: row.id };
  });
  const find = vi.fn(async ({ collection }: { collection: string }) => {
    if (collection === 'pages')
      return {
        docs: [
          ...(options.legal === 'none' || options.legal === 'pd'
            ? []
            : [{ key: 'community-rules', documentVersion: 'rules-7' }]),
          ...(options.legal === 'none' || options.legal === 'rules'
            ? []
            : [{ key: 'personal-data-consent', documentVersion: 'pd-9' }]),
        ],
      };
    if (collection === 'plans') return { docs: options.plans ?? initialPlans() };
    if (collection === 'badges')
      return {
        docs: [
          'level-newcomer',
          'level-fan',
          'level-superfan',
          'level-legend',
          'manual-unearned',
        ].map((code, index) => ({ id: 8000 + index, code })),
      };
    if (collection === 'forumCategories')
      return {
        docs:
          options.categories === false
            ? []
            : forumCategories.map((entry, index) => ({
                id: 7000 + index,
                slug: entry.slug,
                isVipOnly: entry.slug === 'vip-lounge',
              })),
      };
    throw new Error(`Unexpected catalog read: ${collection}`);
  });
  const count = vi.fn(async () => ({ totalDocs: options.home ? 1 : 0 }));
  const execute = vi.fn(async () => ({ rows: [] }));
  const payload = {
    create,
    update,
    find,
    count,
    db: { drizzle: { execute } },
    collections: new Proxy(
      {},
      {
        get: (_target, name) => ({ config: { versions: editorial.has(String(name)), fields: [] } }),
      },
    ),
  } as unknown as Payload;
  const writer = demoWriter(payload);
  const counters = vi.spyOn(writer, 'counters');
  const collection = (slug: CollectionSlug) => ledger.filter((row) => row.collection === slug);
  return {
    payload,
    writer,
    ledger,
    contexts,
    assets,
    events,
    create,
    update,
    collection,
    execute,
    counters,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  io.uri = 'postgres://unit.invalid/greywiese_verify';
  io.send.mockImplementation(async () => ({}));
});

describe('fictional demo account graph', () => {
  it('creates only reserved identities, valid grants and owned records without publishing credentials', async () => {
    const graph = fixture();
    const accounts = await seedAccounts(graph.payload, graph.writer, batch, now);
    expect(accounts.fans).toHaveLength(300);
    expect(accounts.moderators).toHaveLength(3);
    expect(accounts.artist.roles).toEqual(['artist']);
    const identities = graph.collection('users');
    expect(new Set(identities.map((row) => row.data.email)).size).toBe(304);
    expect(new Set(identities.map((row) => row.data.password)).size).toBe(304);
    for (const row of identities) {
      expect(row.data.email).toMatch(/@greywiese\.invalid$/u);
      expect(row.data.password).toMatch(/^[\w-]{32}$/u);
      expect(row.data.countryCode).toBe('ZZ');
      expect(row.data.consentRulesVersion).toBe('rules-7');
      expect(row.data.consentPdVersion).toBe('pd-9');
      expect(Date.parse(String(row.data.createdAt))).toBeLessThan(now);
      expect(Date.parse(String(row.data.lastSeenAt))).toBeGreaterThanOrEqual(
        Date.parse(String(row.data.createdAt)),
      );
      expect(row.data.roles).not.toContain('admin');
    }
    expect(accounts.fans.filter((fan) => fan.roles.includes('vip'))).toHaveLength(25);
    for (const row of graph.collection('payments')) {
      expect(row.data).toMatchObject({
        provider: 'fake',
        status: 'succeeded',
        payload: { demo: true, mode: 'test' },
      });
      const grant = graph
        .collection('subscriptions')
        .find((entry) => entry.id === row.data.subscription);
      expect(grant?.data.user).toBe(row.data.user);
      expect(grant?.data.amount).toBe(row.data.amount);
      expect(Date.parse(String(grant?.data.currentPeriodStart))).toBeLessThan(now);
      expect(Date.parse(String(grant?.data.currentPeriodEnd))).toBeGreaterThan(now);
    }
    expect(new Set(graph.collection('userBadges').map((row) => row.data.sourceKey)).size).toBe(
      graph.collection('userBadges').length,
    );
    expect(graph.collection('userBadges').some((row) => row.data.badge === 8004)).toBe(false);
    expect(io.mkdir).toHaveBeenCalledWith('.local', { recursive: true, mode: 0o700 });
    const saved = io.writeFile.mock.calls[0];
    expect(saved?.[0]).toBe('.local/demo-credentials-verification.json');
    expect(saved?.[2]).toEqual({ mode: 0o600 });
    const credentials = records(JSON.parse(saved?.[1] ?? 'null'));
    expect(credentials).toHaveLength(6);
    for (const credential of credentials)
      expect(JSON.stringify(accounts)).not.toContain(String(credential.password));
    expect(new Set(graph.contexts).size).toBe(graph.contexts.length);
    expect(demoContext).not.toHaveProperty('_payloadCloudStorage');
    expect(graph.collection('notifications')).toEqual([]);
  });
  it.each(['none', 'rules', 'pd'] as const)(
    'refuses incomplete legal consent baseline (%s) before creating identities',
    async (legal) => {
      const graph = fixture({ legal });
      await expect(seedAccounts(graph.payload, graph.writer, batch, now)).rejects.toThrow(
        'legal baseline',
      );
      expect(graph.create).not.toHaveBeenCalled();
      expect(io.writeFile).not.toHaveBeenCalled();
    },
  );
  it('uses the ordinary private credential path only for the exact primary local database', async () => {
    io.uri = 'postgres://unit.invalid/greywiese';
    const graph = fixture();
    await seedAccounts(graph.payload, graph.writer, batch, now);
    expect(io.writeFile.mock.calls[0]?.[0]).toBe('.local/demo-credentials.json');
  });
  it('refuses a missing active plan or missing editorial local price', async () => {
    const missingPlans = fixture({ plans: initialPlans().slice(0, 2) });
    await expect(
      seedAccounts(missingPlans.payload, missingPlans.writer, batch, now),
    ).rejects.toThrow('three system plans');
    const plans = initialPlans();
    plans[0]?.prices.splice(0);
    const missingPrice = fixture({ plans });
    await expect(
      seedAccounts(missingPrice.payload, missingPrice.writer, batch, now),
    ).rejects.toThrow('local plan price');
    expect(missingPrice.collection('payments')).toEqual([]);
    expect(io.writeFile).not.toHaveBeenCalled();
  });
});

describe('bilingual editorial and commerce demo graph', () => {
  it('keeps public and private media separate, relationships valid and every purchase in TEST mode', async () => {
    const graph = fixture();
    const accounts = await seedAccounts(graph.payload, graph.writer, batch, now);
    const content = await seedContent(graph.payload, graph.writer, accounts, batch, now);
    expect(content.art).toHaveLength(60);
    expect(content.albums).toHaveLength(2);
    expect(content.tracks).toHaveLength(12);
    expect(new Set(content.tracks).size).toBe(12);
    const mediaIds = new Set(graph.collection('media').map((row) => row.id));
    const privateIds = new Set(graph.collection('privateMedia').map((row) => row.id));
    for (const track of graph.collection('tracks')) {
      expect(content.albums).toContain(track.data.album);
      expect(privateIds.has(Number(track.data.audio))).toBe(true);
      expect(track.data.duration).toBe(8);
      expect(track.locales.ru?.title).not.toBe(track.locales.uk?.title);
    }
    for (const item of graph.collection('galleryItems')) {
      const photo = z.object({ relationTo: z.string(), value: z.number() }).parse(item.data.photo);
      expect(
        photo.relationTo === 'privateMedia'
          ? privateIds.has(photo.value)
          : mediaIds.has(photo.value),
      ).toBe(true);
      expect(photo.relationTo === 'privateMedia').toBe(Number(item.data.minLevel) > 0);
    }
    const events = graph.collection('events');
    const upcoming = events.filter((row) => row.data.status === 'scheduled');
    expect(upcoming.map((row) => row.data.city)).toEqual(['Киев', 'Варшава', 'Прага', 'Берлин']);
    expect(upcoming.map((row) => row.locales.uk?.city)).toEqual([
      'Київ',
      'Варшава',
      'Прага',
      'Берлін',
    ]);
    expect(upcoming[3]?.data).toMatchObject({
      slug: 'demo-evening-7',
      countryCode: 'DE',
      timezone: 'Europe/Berlin',
    });
    expect(events.slice(3, 6).map((row) => row.data.slug)).toEqual([
      'demo-evening-4',
      'demo-evening-5',
      'demo-evening-6',
    ]);
    expect(events.filter((row) => row.data.status === 'completed')).toHaveLength(3);
    for (const event of events)
      expect(Date.parse(String(event.data.startsAt)) > now).toBe(event.data.status === 'scheduled');
    for (const course of graph.collection('courses')) {
      expect(course.data.nativeCheckoutEnabled).toBe(false);
      const episodes = records(course.data.episodes);
      expect(episodes[0]?.isFreePreview).toBe(true);
      expect(episodes.slice(1).every((episode) => episode.isFreePreview === false)).toBe(true);
      for (const tariff of records(course.data.tariffs)) {
        expect(records(tariff.prices).map((price) => price.currency)).toEqual([
          'EUR',
          'RUB',
          'UAH',
        ]);
        expect(
          records(tariff.prices).every(
            (price) => Number.isInteger(price.amount) && Number(price.amount) > 0,
          ),
        ).toBe(true);
      }
      expect(course.locales.ru?.title).not.toBe(course.locales.uk?.title);
      for (const locale of ['ru', 'uk'] as const) {
        const instructor = z
          .object({ name: z.string().min(1), user: z.number() })
          .parse(course.locales[locale]?.instructor);
        expect(instructor.user).toBe(accounts.artist.id);
        expect(instructor.name).not.toBe(accounts.artist.nickname);
        expect(auditText(instructor.name, locale).filter(isLeftoverFinding)).toEqual([]);
      }
    }
    for (const post of graph.collection('posts')) {
      expect(post.data.author).toBe(accounts.artist.id);
      const text = JSON.stringify(post.data.body);
      expect(text).toContain('https://www.youtube.com/watch?v=');
      expect(text).toContain('pullQuote');
      expect(text).not.toContain('courseCTA');
      expect(post.locales.ru?.body).not.toEqual(post.locales.uk?.body);
    }
    for (const reel of graph.collection('reels'))
      expect(new URL(String(reel.data.url)).hostname).toBe('example.invalid');
    for (const row of graph.collection('payments'))
      expect(row.data).toMatchObject({ provider: 'fake', payload: { demo: true, mode: 'test' } });
    for (const file of graph.assets) expect(file.name).not.toMatch(/\.svg$/iu);
    expect(graph.collection('pages')).toHaveLength(1);
    expect(graph.collection('pages')[0]?.locales.ru?.body).not.toEqual(
      graph.collection('pages')[0]?.locales.uk?.body,
    );
    expect(graph.collection('products')).toHaveLength(13);
    expect(graph.collection('products').filter((row) => row.data.isDrop)).toHaveLength(2);
  });
  it('preserves an existing artist home instead of writing a demo replacement', async () => {
    const graph = fixture({ home: true });
    const accounts = await seedAccounts(graph.payload, graph.writer, batch, now);
    await seedContent(graph.payload, graph.writer, accounts, batch, now);
    expect(graph.collection('pages')).toEqual([]);
    expect(graph.update.mock.calls.some(([input]) => input.collection === 'pages')).toBe(false);
  });
  it('keeps each authored rich-text paragraph as its own escaped text node', () => {
    const body = richText('Первый <script>\n\nДругий & рядок');
    expect(body.root.children).toHaveLength(2);
    const paragraphs = z
      .array(z.object({ children: z.array(z.object({ text: z.string() })) }))
      .parse(body.root.children);
    expect(paragraphs.map((paragraph) => paragraph.children[0]?.text)).toEqual([
      'Первый <script>',
      'Другий & рядок',
    ]);
  });
});

describe('community demo ownership and privacy invariants', () => {
  it('uses private storage, three distinct city contributors, valid contest votes and gated localized discussions', async () => {
    const graph = fixture();
    const accounts = await seedAccounts(graph.payload, graph.writer, batch, now);
    const content = await seedContent(graph.payload, graph.writer, accounts, batch, now);
    io.send.mockImplementation(async (command) => {
      expect(graph.collection('fanUploads').length).toBeGreaterThan(0);
      expect(command.input).toMatchObject({
        Bucket: 'fixture-private',
        CacheControl: 'private, no-store',
      });
      expect(command.input.Key).toMatch(
        /^fans\/processed\/demo-unit-reserved\/\d+\/(?:paper\.webp|motion\.mp4)$/u,
      );
      return {};
    });
    const community = await seedCommunity(
      graph.payload,
      graph.writer,
      accounts,
      content,
      batch,
      now,
    );
    const uploads = graph.collection('fanUploads');
    expect(uploads).toHaveLength(100);
    expect(uploads.slice(-2).map((row) => row.data.caption)).toEqual([
      'Тихо у окна',
      'Круг в тетради',
    ]);
    for (const upload of uploads) {
      expect(String(upload.data.caption)).not.toMatch(/[іїєґ]/iu);
      expect(String(upload.data.textBody)).not.toMatch(/[іїєґ]/iu);
      expect(Boolean(upload.data.textBody)).toBe(upload.data.kind === 'text');
    }
    expect(uploads.filter((row) => row.data.kind === 'video')).toHaveLength(40);
    expect(uploads.filter((row) => row.data.source === 'fanCam')).toHaveLength(20);
    const locations = new Map<string, Set<unknown>>();
    for (const upload of uploads) {
      expect(upload.data).toMatchObject({
        language: 'ru',
        cityOptIn: true,
        shareAttribution: true,
        rightsConfirmed: true,
        isAdult: false,
        countryCode: 'ZZ',
        status: 'approved',
        processingStatus: 'ready',
      });
      expect(content.tracks).toContain(upload.data.linkedTrack);
      expect(content.events).toContain(upload.data.linkedEvent);
      const authors = locations.get(String(upload.data.city)) ?? new Set();
      authors.add(upload.data.author);
      locations.set(String(upload.data.city), authors);
      if (upload.data.kind === 'text') expect(upload.data).not.toHaveProperty('originalKey');
      else expect(upload.data.posterKey).toMatch(/paper\.webp$/u);
    }
    expect(locations.size).toBe(fanCities.length);
    expect([...locations.values()].every((authors) => authors.size >= 3)).toBe(true);
    for (const vote of graph.collection('contestVotes')) {
      const upload = uploads.find((entry) => entry.id === vote.data.upload);
      expect(upload?.data.contest).toBe(vote.data.contest);
    }
    expect(community.contests).toHaveLength(2);
    expect(uploads.filter((row) => row.data.contest === community.contests[0])).toHaveLength(12);
    expect(uploads.filter((row) => row.data.contest === community.contests[1])).toHaveLength(6);
    const closed = graph.collection('contests').find((row) => row.id === community.contests[1]);
    expect(closed?.locales.ru).toMatchObject({ status: 'closed' });
    expect(closed?.locales.uk).toMatchObject({ status: 'closed' });
    const threadRows = graph.collection('threads');
    expect(threadRows).toHaveLength(demoThreads.length);
    expect(threadRows.filter((row) => row.data.isOfficial)).toHaveLength(1);
    const allUsers = new Map(
      [accounts.artist, ...accounts.moderators, ...accounts.fans].map((user) => [user.id, user]),
    );
    for (const thread of threadRows) {
      const author = allUsers.get(Number(thread.data.author));
      expect(author).toBeDefined();
      expect(Date.parse(String(thread.data.createdAt))).toBeGreaterThan(
        Date.parse(author?.createdAt ?? ''),
      );
      if (thread.data.isVipOnly) expect(author?.roles).toContain('vip');
      if (thread.data.linkedCollection === 'videos')
        expect(content.videos).toContain(thread.data.linkedId);
      if (thread.data.linkedCollection === 'posts')
        expect(content.posts).toContain(thread.data.linkedId);
    }
    for (const post of graph.collection('posts_forum')) {
      const thread = threadRows.find((entry) => entry.id === post.data.thread);
      const author = allUsers.get(Number(post.data.author));
      expect(author).toBeDefined();
      expect(thread?.data.language).toBe('ru');
      expect(post.data.markdown).not.toMatch(/[іїєґ]/iu);
      if (thread?.data.isVipOnly) expect(author?.roles).toContain('vip');
      expect(Date.parse(String(post.data.createdAt))).toBeGreaterThan(
        Date.parse(author?.createdAt ?? ''),
      );
      if (post.data.parent) {
        const parent = graph
          .collection('posts_forum')
          .find((entry) => entry.id === post.data.parent);
        expect(parent?.data.thread).toBe(post.data.thread);
        expect(post.data.depth).toBe(1);
      }
    }
    const award = graph
      .collection('userBadges')
      .find((row) => row.data.sourceKey === `demo:${batch}:winner`);
    const winningUpload = uploads.find((row) => row.id === closed?.locales.ru?.winnerUpload);
    expect(award?.data.user).toBe(winningUpload?.data.author);
    expect(io.send).toHaveBeenCalled();
    expect(new Set(graph.contexts).size).toBe(graph.contexts.length);
    expect(graph.collection('notifications')).toEqual([]);
  });
  it('retains the owned upload record before a failed object write for safe cleanup', async () => {
    const graph = fixture();
    const accounts = await seedAccounts(graph.payload, graph.writer, batch, now);
    const content = await seedContent(graph.payload, graph.writer, accounts, batch, now);
    io.send.mockRejectedValueOnce(new Error('object storage unavailable'));
    await expect(
      seedCommunity(graph.payload, graph.writer, accounts, content, batch, now),
    ).rejects.toThrow('object storage unavailable');
    const interrupted = graph.collection('fanUploads');
    expect(interrupted).toHaveLength(1);
    expect(interrupted[0]?.data.demo).toBe(true);
    expect(interrupted[0]?.data.originalKey).toMatch(/^fans\/processed\/demo-unit-reserved\//u);
    expect(graph.collection('threads')).toEqual([]);
  });
  it('refuses to create threads in an unknown system category', async () => {
    const graph = fixture({ categories: false });
    const accounts = await seedAccounts(graph.payload, graph.writer, batch, now);
    const content = await seedContent(graph.payload, graph.writer, accounts, batch, now);
    await expect(
      seedCommunity(graph.payload, graph.writer, accounts, content, batch, now),
    ).rejects.toThrow('Missing system forum category');
    expect(graph.collection('threads')).toEqual([]);
  });
});

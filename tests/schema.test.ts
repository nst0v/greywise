import { describe, expect, it, vi } from 'vitest';

import { portalCollections } from '@/collections';

import type { Access, AccessResult, CollectionConfig, Field, PayloadRequest } from 'payload';

const roles = ['fan', 'vip', 'moderator', 'artist', 'admin'] as const;
type Role = (typeof roles)[number];
const staffRoles: readonly Role[] = ['moderator', 'artist', 'admin'];
const editorRoles: readonly Role[] = ['artist', 'admin'];

const policyGroups = {
  users: ['users'],
  audit: ['authAuditLogs', 'privateDataViews'],
  editorLedger: ['backupReports', 'analyticsVisitors', 'analyticsDays'],
  media: ['media'],
  admin: ['promoCodes', 'webhookEvents', 'pageViews', 'notificationDeliveries'],
  editors: [
    'privateMedia',
    'redirects',
    'adRequests',
    'shortLinks',
    'fanOfMonth',
    'courseWaitlist',
    'questionAnswers',
  ],
  content: [
    'pages',
    'albums',
    'tracks',
    'videos',
    'galleryAlbums',
    'galleryItems',
    'events',
    'posts',
    'postCategories',
    'news',
    'faqs',
    'reels',
    'courses',
    'productCategories',
    'products',
    'contests',
    'announcements',
    'polls',
  ],

  publicEditors: ['forumCategories', 'badges', 'plans'],
  publicStaff: ['fanUploads'],
  forum: ['threads', 'posts_forum'],
  moderated: ['fanQuestions', 'chatMessages'],
  privateReactions: ['questionLikes', 'questionFollows', 'questionBookmarks'],
  staff: ['wordFilters', 'moderationTemplates'],
  safety: ['reports', 'appeals'],
  copyright: ['copyrightNotices'],
  appendOnly: ['moderationActions'],
  revisions: ['postRevisions'],
  enrollments: ['courseEnrollments'],
  shopLedger: ['shopInterests', 'stockAdjustments', 'stockReservations', 'ticketCodes'],
  shopOrders: ['orders'],
  owner: [
    'socialAccounts',
    'uploadSessions',
    'eventAttendance',
    'subscriptions',
    'payments',
    'giftSubscriptions',
    'carts',
    'reactions',
    'threadSubscriptions',
    'mentions',
    'favorites',
    'contestVotes',
    'pollVotes',
    'userBadges',
    'xpEvents',
    'badgeEvents',
    'notificationPrefs',
    'notifications',
    'telegramLinks',
  ],
} as const;
type PolicyGroup = keyof typeof policyGroups;
const ownerFields: Record<string, string> = {
  giftSubscriptions: 'buyer',
  uploadSessions: 'owner',
  mentions: 'mentionedUser',
  reports: 'reporter',
  appeals: 'user',
};

function groupFor(slug: string): PolicyGroup {
  for (const [group, slugs] of Object.entries(policyGroups)) {
    if ((slugs as readonly string[]).includes(slug)) return group as PolicyGroup;
  }
  throw new Error(`Missing independent access expectation: ${slug}`);
}

function request(role: Role | null): PayloadRequest {
  return {
    context: {},
    payloadAPI: 'local',
    user: role ? { id: 42, roles: [role], collection: 'users' } : null,
    payload: {
      db: { drizzle: { execute: vi.fn().mockResolvedValue({ rows: [] }) } },
      find: vi.fn().mockResolvedValue({
        docs: role === 'vip' ? [{ plan: { level: 1, isActive: true } }] : [],
        totalDocs: role === 'vip' ? 1 : 0,
      }),
    },
    i18n: { language: 'ru' },
  } as unknown as PayloadRequest;
}

async function check(rule: Access | undefined, req: PayloadRequest): Promise<AccessResult> {
  if (!rule) throw new Error('Missing explicit access rule');
  return rule({ req, id: 42 });
}

function* fieldsIn(fields: Field[], prefix = ''): Generator<{ field: Field; path: string }> {
  for (const field of fields) {
    const path = `${prefix}${'name' in field ? field.name : field.type}`;
    yield { field, path };
    if ('fields' in field) yield* fieldsIn(field.fields, `${path}.`);
    if (field.type === 'blocks') {
      for (const block of field.blocks)
        if (typeof block !== 'string') yield* fieldsIn(block.fields, `${path}.${block.slug}.`);
    }
    if (field.type === 'tabs')
      for (const tab of field.tabs) yield* fieldsIn(tab.fields, `${path}.`);
  }
}

function bilingual(value: unknown, path: string) {
  expect(value, path).toEqual(
    expect.objectContaining({ ru: expect.any(String), uk: expect.any(String) }),
  );
  if (value && typeof value === 'object') {
    expect(Reflect.get(value, 'ru'), path).not.toBe('');
    expect(Reflect.get(value, 'uk'), path).not.toBe('');
    expect(Reflect.get(value, 'uk'), path).not.toMatch(/[ыэъё]/iu);
  }
}

describe('schema collection contract', () => {
  it('registers every requested collection exactly once with an independent access expectation', () => {
    const expected = Object.values(policyGroups).flat();
    const actual = portalCollections.map(({ slug }) => slug);
    expect(expected).toHaveLength(79);
    expect(new Set(actual).size).toBe(actual.length);
    expect(actual.sort()).toEqual([...expected].sort());
  });

  it.each(portalCollections.map((collection) => [collection.slug, collection] as const))(
    '%s declares access, timestamps and bilingual admin labels',
    (slug, collection) => {
      expect(collection.timestamps, slug).toBe(true);
      bilingual(collection.labels?.singular, `${slug}.singular`);
      bilingual(collection.labels?.plural, `${slug}.plural`);
      bilingual(collection.admin?.group, `${slug}.group`);
      for (const operation of ['create', 'read', 'update', 'delete', 'admin'] as const)
        expect(collection.access?.[operation], `${slug}.${operation}`).toBeTypeOf('function');
    },
  );

  it('indexes every filterable scalar and foreign key, including nested fields and blocks', () => {
    const filterable = [
      'text',
      'email',
      'number',
      'date',
      'checkbox',
      'select',
      'relationship',
      'upload',
    ];
    for (const collection of portalCollections) {
      for (const { field, path } of fieldsIn(collection.fields)) {
        if (filterable.includes(field.type))
          expect('index' in field && field.index, `${collection.slug}.${path}`).toBe(true);
      }
    }
  });

  it.each(portalCollections.map((collection) => [collection.slug, collection] as const))(
    '%s labels every authored field and enum in both admin languages',
    (_slug, collection) => {
      for (const { field, path } of fieldsIn(collection.fields)) {
        if ('name' in field && 'label' in field)
          bilingual(field.label, `${collection.slug}.${path}`);
        if (field.type === 'select') {
          for (const option of field.options)
            bilingual(
              typeof option === 'string' ? undefined : option.label,
              `${collection.slug}.${path}.option`,
            );
        }
      }
    },
  );

  it('resolves every relationship to a registered collection', () => {
    const registered = new Set(portalCollections.map(({ slug }) => slug));
    for (const collection of portalCollections) {
      for (const { field, path } of fieldsIn(collection.fields)) {
        if (field.type !== 'relationship' && field.type !== 'upload') continue;
        for (const target of Array.isArray(field.relationTo)
          ? field.relationTo
          : [field.relationTo])
          expect(registered.has(target), `${collection.slug}.${path} -> ${target}`).toBe(true);
      }
    }
  });

  it('uses localized unique slugs and protects draft/version history', async () => {
    for (const collection of portalCollections) {
      for (const { field } of fieldsIn(collection.fields)) {
        if (
          !('name' in field) ||
          field.name !== 'slug' ||
          !('localized' in field) ||
          !field.localized
        )
          continue;
        expect('unique' in field && field.unique, collection.slug).toBe(true);
        expect(collection.hooks?.beforeValidate?.length, collection.slug).toBeGreaterThan(0);
      }
      if (!collection.versions) continue;
      expect(collection.versions).toMatchObject({ drafts: { schedulePublish: true } });
      expect(await check(collection.access?.readVersions, request('fan')), collection.slug).toBe(
        false,
      );
      expect(await check(collection.access?.readVersions, request('vip')), collection.slug).toBe(
        false,
      );
      expect(await check(collection.access?.readVersions, request('artist')), collection.slug).toBe(
        true,
      );
      if (collection.slug === 'questionAnswers')
        expect(await check(collection.access?.readVersions, request('moderator'))).toBe(false);
    }
  });

  it('declares every required composite uniqueness constraint', () => {
    const unique: Record<string, string[]> = {
      socialAccounts: ['provider', 'providerId'],
      eventAttendance: ['event', 'user', 'type'],
      payments: ['provider', 'providerPaymentId'],
      webhookEvents: ['provider', 'eventId'],
      reactions: ['user', 'targetCollection', 'targetId', 'type'],
      contestVotes: ['contest', 'user'],
      pollVotes: ['poll', 'user'],
      chatMessages: ['author', 'clientKey'],
      fanQuestions: ['author', 'requestId'],
      questionLikes: ['question', 'user'],
      questionFollows: ['question', 'user'],
      questionBookmarks: ['question', 'user'],
      userBadges: ['badge', 'user'],
      pageViews: [
        'date',
        'path',
        'locale',
        'referrerHost',
        'utmSource',
        'utmMedium',
        'utmCampaign',
      ],
    };
    for (const [slug, fields] of Object.entries(unique)) {
      const collection = portalCollections.find((entry) => entry.slug === slug);
      expect(
        collection?.indexes?.some(
          (index) =>
            index.unique &&
            fields.length === index.fields.length &&
            fields.every((field) => index.fields.includes(field)),
        ),
        slug,
      ).toBe(true);
    }
    const xpEvents = portalCollections.find(({ slug }) => slug === 'xpEvents');
    const answers = portalCollections.find(({ slug }) => slug === 'questionAnswers');
    expect(
      answers?.fields.find((field) => 'name' in field && field.name === 'question'),
    ).toMatchObject({ unique: true });
    expect(
      xpEvents?.fields.find((field) => 'name' in field && field.name === 'eventKey'),
    ).toMatchObject({ unique: true });
    const products = portalCollections.find(({ slug }) => slug === 'products');
    const sku =
      products && [...fieldsIn(products.fields)].find(({ path }) => path === 'variants.sku')?.field;
    expect(sku && 'unique' in sku && sku.unique).toBe(true);
  });

  it('denies ordinary field writes to every persisted counter, including administrator writes', async () => {
    for (const collection of portalCollections) {
      for (const { field, path } of fieldsIn(collection.fields)) {
        if (field.type !== 'number' || !field.custom?.counter) continue;
        expect(field.admin?.readOnly, `${collection.slug}.${path}`).toBe(true);
        for (const role of roles) {
          expect(
            await field.access?.create?.({ req: request(role) }),
            `${collection.slug}.${path}.create.${role}`,
          ).toBe(false);
          expect(
            await field.access?.update?.({ req: request(role) }),
            `${collection.slug}.${path}.update.${role}`,
          ).toBe(false);
        }
      }
    }
  });

  it('keeps editorial REST available to the CMS and disables unused mutation surfaces', () => {
    for (const collection of portalCollections) {
      if (
        collection.versions ||
        [
          'users',
          'authAuditLogs',
          'backupReports',
          'shortLinks',
          'adRequests',
          'media',
          'privateMedia',
          'fanUploads',
          'fanQuestions',
          'courseEnrollments',
          'courseWaitlist',
          'plans',
          'promoCodes',
          'webhookEvents',
          'ticketCodes',
          'moderationTemplates',
          'copyrightNotices',
          'badges',
          'userBadges',
        ].includes(collection.slug)
      ) {
        expect(collection.endpoints).not.toBe(false);
        continue;
      }
      expect(collection.endpoints, collection.slug).toBe(false);
    }
  });

  it('only lets staff resolve question relationships over the CMS API', async () => {
    const questions = portalCollections.find(({ slug }) => slug === 'fanQuestions');
    for (const role of [...roles, null]) {
      const req = request(role);
      req.payloadAPI = 'REST';
      expect(await check(questions?.access?.read, req)).toBe(
        role !== null && staffRoles.includes(role),
      );
      for (const operation of ['create', 'update', 'delete'] as const)
        expect(await check(questions?.access?.[operation], req)).toBe(false);
    }
  });
});

function writeAllowed(group: PolicyGroup, role: Role, operation: 'create' | 'update' | 'delete') {
  if (group === 'copyright') return operation === 'update' && editorRoles.includes(role);
  if (
    group === 'audit' ||
    group === 'editorLedger' ||
    group === 'shopLedger' ||
    group === 'shopOrders'
  )
    return false;
  if (group === 'owner' || group === 'privateReactions' || group === 'moderated') return false;
  if (group === 'users')
    return operation === 'update' || (operation === 'create' && role === 'admin');
  if (group === 'admin') return role === 'admin';
  if (group === 'forum') return role === 'admin';
  if (group === 'revisions') return role === 'admin' && operation === 'create';
  if (
    group === 'editors' ||
    group === 'content' ||
    group === 'publicEditors' ||
    group === 'enrollments'
  )
    return editorRoles.includes(role);
  if (group === 'appendOnly' && operation !== 'create') return false;
  return staffRoles.includes(role);
}

function expectedRead(group: PolicyGroup, role: Role | null): 'owner' | 'public' | boolean {
  if (group === 'privateReactions') return role ? 'owner' : false;
  if (group === 'audit') return role === 'admin';
  if (group === 'copyright') return role !== null && editorRoles.includes(role);
  if (group === 'shopLedger') return role !== null && editorRoles.includes(role);
  if (group === 'shopOrders')
    return role && editorRoles.includes(role) ? true : role ? 'owner' : false;
  if (group === 'media') return true;
  if (group === 'admin') return role === 'admin';
  if (group === 'editors' || group === 'editorLedger')
    return role !== null && editorRoles.includes(role);
  if (group === 'staff' || group === 'appendOnly' || group === 'revisions')
    return role !== null && staffRoles.includes(role);
  if (group === 'enrollments')
    return role && editorRoles.includes(role) ? true : role ? 'owner' : false;
  if (group === 'owner' || group === 'users')
    return role === 'admin' ? true : role ? 'owner' : false;
  if (group === 'safety') return role && staffRoles.includes(role) ? true : role ? 'owner' : false;
  return role && staffRoles.includes(role) ? true : 'public';
}

describe.each(portalCollections.map((collection) => [collection.slug, collection] as const))(
  'schema access matrix: %s',
  (slug, collection: CollectionConfig) => {
    const group = groupFor(slug);
    it.each(roles)('%s receives only its declared collection permissions', async (role) => {
      const req = request(role);
      for (const operation of ['create', 'update', 'delete'] as const) {
        const result = await check(collection.access?.[operation], req);
        if (group === 'users' && operation === 'update' && role !== 'admin')
          expect(result).toEqual({ id: { equals: 42 } });
        else if (slug === 'appeals' && operation !== 'create') expect(result).toBe(false);
        else
          expect(result, `${slug}.${operation}.${role}`).toBe(writeAllowed(group, role, operation));
      }
      const result = await check(collection.access?.read, req);
      const read =
        slug === 'moderationActions'
          ? role === 'admin'
          : slug === 'userBadges' && editorRoles.includes(role)
            ? true
            : expectedRead(group, role);
      if (read === 'owner')
        expect(result).toEqual({
          [group === 'users' ? 'id' : (ownerFields[slug] ?? 'user')]: { equals: 42 },
        });
      else if (read === 'public') {
        expect(result).toBeTypeOf('object');
        expect(Object.keys(result)).not.toHaveLength(0);
        if (group === 'content' && slug !== 'announcements') {
          const serialized = JSON.stringify(result);
          expect(serialized).toContain('"_status"');
          expect(serialized).toContain('"publishedAt"');
          expect(serialized).toContain('"minLevel"');
        }
      } else expect(result).toBe(read);
      expect(await collection.access?.admin?.({ req })).toBe(staffRoles.includes(role));
    });

    it('denies anonymous writes and constrains or denies anonymous reads', async () => {
      const req = request(null);
      for (const operation of ['create', 'update', 'delete'] as const)
        expect(await check(collection.access?.[operation], req)).toBe(false);
      const result = await check(collection.access?.read, req);
      const read = expectedRead(group, null);
      if (read === 'public') expect(result).toBeTypeOf('object');
      else expect(result).toBe(read);
      expect(await collection.access?.admin?.({ req })).toBe(false);
    });
  },
);

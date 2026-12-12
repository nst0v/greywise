import type { CollectionSlug } from 'payload';

export const scannerRoles = ['guest', 'fan', 'vip', 'moderator', 'artist', 'admin'] as const;
export type ScannerRole = (typeof scannerRoles)[number];
export const collectionOperations = ['create', 'read', 'update', 'delete'] as const;
export type CollectionOperation = (typeof collectionOperations)[number];
type Result = 'allow' | 'deny' | 'scope' | 'public-media';
type Policy = (role: ScannerRole, operation: CollectionOperation) => Result;
const staff = (role: ScannerRole) => ['moderator', 'artist', 'admin'].includes(role);
const editor = (role: ScannerRole) => ['artist', 'admin'].includes(role);
const admin = (role: ScannerRole) => role === 'admin';
const permission = (allowed: boolean): Result => (allowed ? 'allow' : 'deny');
const ownerRead = (role: ScannerRole): Result =>
  admin(role) ? 'allow' : role === 'guest' ? 'deny' : 'scope';
const policies = {
  content: (role, operation) =>
    operation === 'read' ? (staff(role) ? 'allow' : 'scope') : permission(editor(role)),
  editor: (role) => permission(editor(role)),
  admin: (role) => permission(admin(role)),
  staff: (role) => permission(staff(role)),
  owner: (role, operation) => (operation === 'read' ? ownerRead(role) : 'deny'),
  editorLedger: (role, operation) => permission(operation === 'read' && editor(role)),
  adminLedger: (role, operation) => permission(operation === 'read' && admin(role)),
  ownedEditorRead: (role, operation) =>
    operation === 'read' ? (editor(role) ? 'allow' : ownerRead(role)) : 'deny',
  enrollment: (role, operation) =>
    operation === 'read' ? (editor(role) ? 'allow' : ownerRead(role)) : permission(editor(role)),
  community: (role, operation) =>
    operation === 'read' ? (staff(role) ? 'allow' : 'scope') : permission(admin(role)),
  fanUpload: (role, operation) =>
    operation === 'read' ? (staff(role) ? 'allow' : 'scope') : permission(staff(role)),
  moderatedRead: (role, operation) =>
    operation === 'read' ? (staff(role) ? 'allow' : 'scope') : 'deny',
  readerOnly: (role, operation) => (operation === 'read' && role !== 'guest' ? 'scope' : 'deny'),
  report: (role, operation) =>
    operation === 'read' ? (staff(role) ? 'allow' : ownerRead(role)) : permission(staff(role)),
  appeal: (role, operation) =>
    operation === 'read'
      ? staff(role)
        ? 'allow'
        : ownerRead(role)
      : permission(operation === 'create' && staff(role)),
  revision: (role, operation) =>
    permission(operation === 'read' ? staff(role) : operation === 'create' && admin(role)),
  moderationLedger: (role, operation) =>
    permission(operation === 'read' ? admin(role) : operation === 'create' && staff(role)),
  copyright: (role, operation) =>
    permission(['read', 'update'].includes(operation) && editor(role)),
  media: (role, operation) =>
    operation === 'read' ? (staff(role) ? 'allow' : 'public-media') : permission(staff(role)),
  users: (role, operation) =>
    operation === 'create'
      ? permission(admin(role))
      : operation === 'delete'
        ? 'deny'
        : ownerRead(role),
} satisfies Record<string, Policy>;

// Expected product policy, independent of the collection functions under test.
const groups = {
  content: [
    'albums',
    'announcements',
    'badges',
    'contests',
    'courses',
    'events',
    'faqs',
    'forumCategories',
    'galleryAlbums',
    'galleryItems',
    'news',
    'pages',
    'plans',
    'polls',
    'postCategories',
    'posts',
    'productCategories',
    'products',
    'reels',
    'tracks',
    'videos',
  ],
  editor: [
    'adRequests',
    'courseWaitlist',
    'fanOfMonth',
    'questionAnswers',
    'redirects',
    'shortLinks',
  ],
  admin: ['notificationDeliveries', 'pageViews', 'promoCodes', 'webhookEvents'],
  staff: ['moderationTemplates', 'wordFilters'],
  owner: [
    'badgeEvents',
    'carts',
    'contestVotes',
    'eventAttendance',
    'favorites',
    'giftSubscriptions',
    'mentions',
    'notificationPrefs',
    'notifications',
    'payments',
    'pollVotes',
    'reactions',
    'socialAccounts',
    'subscriptions',
    'telegramLinks',
    'threadSubscriptions',
    'uploadSessions',
    'xpEvents',
  ],
  editorLedger: [
    'analyticsDays',
    'analyticsVisitors',
    'backupReports',
    'shopInterests',
    'stockAdjustments',
    'stockReservations',
    'ticketCodes',
  ],
  adminLedger: ['authAuditLogs', 'privateDataViews'],
  ownedEditorRead: ['orders', 'userBadges'],
  enrollment: ['courseEnrollments'],
  community: ['posts_forum', 'threads'],
  fanUpload: ['fanUploads'],
  moderatedRead: ['chatMessages', 'fanQuestions'],
  readerOnly: ['questionBookmarks', 'questionFollows', 'questionLikes'],
  report: ['reports'],
  appeal: ['appeals'],
  revision: ['postRevisions'],
  moderationLedger: ['moderationActions'],
  copyright: ['copyrightNotices'],
  media: ['media'],
  users: ['users'],
  // Private originals require editorial capability; fan mutations use an internal context.
  privateMedia: ['privateMedia'],
} as const satisfies Record<string, readonly CollectionSlug[]>;

export const collectionMatrix = Object.entries(groups).flatMap(([group, collections]) =>
  collections.map((collection) => ({
    collection,
    group,
    policy: group === 'privateMedia' ? policies.editor : policies[group as keyof typeof policies],
  })),
);

import type { Locale } from '@/i18n/config';
import type { reactionTypes } from '@/modules/schema/community-constants';

export type ForumReaction = (typeof reactionTypes)[number];
export type ForumReactions = Record<ForumReaction, { count: number; active: boolean }>;
export type ForumAuthor = {
  id: number;
  nickname: string;
  isArtist: boolean;
  badges?: { code: string; title: string; rarity: 'common' | 'rare' | 'epic' | 'legendary' }[];
};
export type ForumImage = { id: number; url: string; alt: string };
export type ForumCategory = {
  id: number;
  slug: string;
  title: string;
  description: string;
  icon: string;
  isVipOnly: boolean;
  isAdult: boolean;
  threadsCount: number;
  postsCount: number;
  lastPostAt: string | null;
};
export type ForumViewer = {
  id?: number;
  canPost: boolean;
  canModerate: boolean;
  isArtist: boolean;
};
export type ForumThreadSummary = {
  moderationStatus?: 'visible' | 'pending' | 'hidden';
  averageReviewMinutes?: number;
  moderationReason?: string;
  id: number;
  title: string;
  category: { id: number; slug: string; title: string };
  author: ForumAuthor;
  language: string;
  isPinned: boolean;
  isLocked: boolean;
  isOfficial: boolean;
  repliesCount: number;
  reactionsCount: number;
  viewsCount: number;
  createdAt: string;
  lastPostAt: string | null;
};
export type ForumLinkedContent = { title: string; url: string; kind: string };
export type ForumThread = ForumThreadSummary & {
  body: string;
  html: string;
  images: ForumImage[];
  reactions: ForumReactions;
  editedAt: string | null;
  deletedAt: string | null;
  following: boolean;
  linkedContent: ForumLinkedContent | null;
};
export type ForumPost = {
  moderationStatus?: 'visible' | 'pending' | 'hidden';
  averageReviewMinutes?: number;
  moderationReason?: string;
  id: number;
  parent: number | null;
  depth: number;
  body: string;
  html: string;
  quote: string | null;
  author: ForumAuthor;
  isOfficial: boolean;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  images: ForumImage[];
  reactions: ForumReactions;
};
export type ForumPage<T> = { items: T[]; nextCursor: string | null };
export type ForumThreadPage = {
  thread: ForumThread;
  posts: ForumPost[];
  nextCursor: string | null;
  viewer: ForumViewer;
};
export type ForumListFilter = 'new' | 'hot' | 'top' | 'unanswered' | 'mine' | 'followed';
export type ForumPostSort = 'oldest' | 'newest' | 'top';
export type ForumLocale = Locale;

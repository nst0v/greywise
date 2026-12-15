import 'server-only';

import { createLocalReq } from 'payload';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { requireUser } from '@/modules/auth/guards';
import { listActiveSessions } from '@/modules/auth/sessions';
import { getLevel } from '@/modules/badges/levels';
import { fanMediaUrl } from '@/modules/fan-uploads/token';

import { nicknameSchema, nicknameSuggestions } from './policies';
import { profileVisibility, readPublicDetails } from './profile-visibility';
import { blocksUser } from './safety-policy';

import type { Locale } from '@/i18n/config';
import type { Media, User } from '@/payload-types';
import type { Where } from 'payload';

export const relationId = (value: number | { id: number } | null | undefined) =>
  typeof value === 'number' ? value : value?.id;
const imageUrl = (value: number | Media | null | undefined) => {
  const raw =
    value && typeof value === 'object' ? (value.sizes?.avatar128?.url ?? value.url) : null;
  if (!raw) return null;
  try {
    const url = new URL(raw, env.NEXT_PUBLIC_SITE_URL);
    return url.origin === new URL(env.NEXT_PUBLIC_SITE_URL).origin
      ? `${url.pathname}${url.search}`
      : null;
  } catch {
    return null;
  }
};

export async function checkNickname(value: string, headers = new Headers()) {
  const parsed = nicknameSchema.safeParse(value);
  if (!parsed.success) return { available: false, suggestions: nicknameSuggestions(value) };
  const payload = await getPayloadClient();
  const { user: current } = await payload.auth({ headers });
  const candidates = [parsed.data, ...nicknameSuggestions(parsed.data)];
  const result = await payload.find({
    collection: 'users',
    overrideAccess: true,
    depth: 0,
    limit: 4,
    select: { nickname: true },
    where: {
      and: [
        { nickname: { in: candidates } },
        ...(current ? [{ id: { not_equals: current.id } }] : []),
      ],
    },
  });
  const used = new Set(result.docs.map((user) => user.nickname));
  return {
    available: !used.has(parsed.data),
    suggestions: candidates.slice(1).filter((candidate) => !used.has(candidate)),
  };
}

export async function getAccountSettings(headers: Headers, locale?: Locale) {
  const { payload, user, req } = await requireUser(headers);
  const [profile, badges, preferences] = await Promise.all([
    payload.findByID({
      collection: 'users',
      id: user.id,
      overrideAccess: false,
      req,
      user,
      depth: 1,
    }),
    payload.find({
      collection: 'userBadges',
      locale: locale ?? user.locale,
      overrideAccess: false,
      req,
      user,
      depth: 1,
      limit: 100,
      select: { badge: true },
      where: { user: { equals: user.id }, revokedAt: { exists: false } },
    }),
    payload.find({
      collection: 'notificationPrefs',
      overrideAccess: false,
      req,
      user,
      depth: 0,
      limit: 100,
      where: { user: { equals: user.id } },
    }),
  ]);
  return {
    user: {
      id: profile.id,
      nickname: profile.nickname,
      bio: profile.bio ?? '',
      birthDate: profile.birthDate ?? '',
      instagram: profile.instagram ?? '',
      telegramHandle: profile.telegramHandle ?? '',
      gender: profile.gender ?? 'unspecified',
      city: profile.city ?? '',
      locale: profile.locale,
      currency: profile.currency ?? (profile.locale === 'uk' ? 'UAH' : 'RUB'),
      timezone: profile.timezone,
      avatarUrl: imageUrl(profile.avatar),
      visibility: profileVisibility(profile),
      privacy: {
        publicProfile: profile.privacy?.publicProfile ?? false,
        hideActivity: profile.privacy?.hideActivity ?? false,
        showBadges: profile.privacy?.showBadges ?? false,
        showUploads: profile.privacy?.showUploads ?? false,
        showCity: profile.privacy?.showCity ?? false,
      },
      interests: profile.interests ?? [],
      pinnedBadges: (profile.pinnedBadges ?? [])
        .map(relationId)
        .filter((id): id is number => id !== undefined),
      onboardingCompletedAt: profile.onboardingCompletedAt ?? null,
      adultConfirmedAt: profile.adultConfirmedAt ?? null,
      notificationPreferences: {
        email: preferences.docs.some((pref) => pref.channel === 'email' && pref.enabled),
        telegram: preferences.docs.some((pref) => pref.channel === 'telegram' && pref.enabled),
      },
    },
    providers: loginMethods(profile),
    badges: badges.docs.map(({ id, badge }) => ({
      id,
      code: typeof badge === 'object' ? badge.code : null,
      title: typeof badge === 'object' ? badge.title : '',
    })),
    sessions: await listActiveSessions(user, headers),
  };
}

export function loginMethods(user: User) {
  return {
    email: Boolean(user.emailLoginEnabled && user._verified),
    telegram: Boolean(user.telegramId),
    vk: Boolean(user.vkId),
  };
}

export async function getPublicProfile(
  nickname: string,
  locale: Locale,
  page = 1,
  headers = new Headers(),
) {
  const parsed = nicknameSchema.safeParse(nickname);
  if (!parsed.success) return null;
  const payload = await getPayloadClient();
  const { user: viewer } = await payload.auth({ headers });
  const req = await createLocalReq({ user: viewer ?? undefined, locale }, payload);
  // Users are private in Payload; this explicit public projection is the only fan directory read.
  const publicProfile: Where = {
    and: [
      { nickname: { equals: parsed.data } },
      { 'privacy.publicProfile': { equals: true } },
      { deletedAt: { exists: false } },
      { anonymizedAt: { exists: false } },
      { bannedAt: { exists: false } },
    ],
  };
  const result = await payload.find({
    collection: 'users',
    overrideAccess: true,
    depth: 1,
    limit: 1,
    locale,
    select: {
      nickname: true,
      bio: true,
      avatar: true,
      city: true,
      privacy: true,
      xp: true,
      level: true,
      pinnedBadges: true,
      memberNumber: true,
      createdAt: true,
    },
    where: publicProfile,
  });
  const user = result.docs[0];
  if (!user || user.privacy?.publicProfile !== true || (viewer && blocksUser(viewer, user.id)))
    return null;
  const hideActivity = Boolean(user.privacy?.hideActivity);
  const [posts, reactions, uploads, badges, details] = await Promise.all([
    hideActivity
      ? Promise.resolve({ totalDocs: 0 })
      : payload.count({
          collection: 'posts_forum',
          overrideAccess: false,
          req,
          where: { author: { equals: user.id } },
        }),
    hideActivity
      ? Promise.resolve({ totalDocs: 0 })
      : payload.count({
          collection: 'reactions',
          overrideAccess: true,
          where: { user: { equals: user.id } },
        }),
    user.privacy?.showUploads && !hideActivity
      ? payload.find({
          collection: 'fanUploads',
          overrideAccess: false,
          req,
          depth: 1,
          limit: 12,
          page,
          sort: ['-likesCount', '-id'],
          select: {
            caption: true,
            editorPick: true,
            status: true,
            deletedAt: true,
            isAdult: true,
            rightsConfirmed: true,
            media: true,
            poster: true,
            processingStatus: true,
            kind: true,
            externalUrl: true,
          },
          where: { author: { equals: user.id } },
        })
      : null,
    user.privacy?.showBadges && !hideActivity && user.pinnedBadges?.length
      ? payload.find({
          collection: 'userBadges',
          overrideAccess: true,
          locale,
          depth: 1,
          limit: 3,
          select: { badge: true },
          where: {
            and: [
              { user: { equals: user.id } },
              { id: { in: user.pinnedBadges.map(relationId) } },
              { revokedAt: { exists: false } },
            ],
          },
        })
      : null,
    readPublicDetails(payload, user, publicProfile),
  ]);
  if (!details) return null;
  return {
    id: user.id,
    hideActivity,
    nickname: user.nickname,
    memberNumber: user.memberNumber ?? null,
    memberSince: user.createdAt,
    bio: user.bio ?? '',
    avatarUrl: imageUrl(user.avatar),
    city: user.privacy?.showCity ? (user.city ?? null) : null,
    ...details,
    stats: {
      posts: posts.totalDocs,
      reactions: reactions.totalDocs,
      xp: hideActivity ? 0 : (user.xp ?? 0),
      level: hideActivity ? 1 : getLevel(user.xp ?? 0).level,
    },
    badges: (user.pinnedBadges ?? []).flatMap((pinned) => {
      const award = badges?.docs.find((candidate) => candidate.id === relationId(pinned));
      const badge = award?.badge;
      return award && badge && typeof badge === 'object'
        ? [{ id: award.id, title: badge.title, code: badge.code, rarity: badge.rarity }]
        : [];
    }),
    uploads:
      uploads?.docs.map((upload) => ({
        id: upload.id,
        caption: upload.caption ?? '',
        editorPick: Boolean(
          upload.editorPick &&
          upload.status === 'approved' &&
          !upload.isAdult &&
          !upload.deletedAt &&
          upload.rightsConfirmed &&
          upload.processingStatus === 'ready',
        ),
        url:
          upload.processingStatus === 'ready' && !upload.externalUrl && upload.kind !== 'text'
            ? fanMediaUrl(upload.id, upload.kind === 'image' ? '800' : 'poster')
            : (imageUrl(upload.poster) ?? imageUrl(upload.media)),
      })) ?? [],
    page: uploads?.page ?? 1,
    totalPages: uploads?.totalPages ?? 1,
  };
}

import 'server-only';

import { createLocalReq } from 'payload';
import { z } from 'zod';

import { isEditor, isStaff } from '@/access';
import { isEnabled } from '@/config/features';
import { getPayloadClient } from '@/lib/payload';
import { AuthError } from '@/modules/auth/errors';
import { demoFanFrame } from '@/modules/demo/fan-frames';
import { contestVoteCounts } from '@/modules/fan-creations/contests';
import { listFanCities } from '@/modules/fan-creations/map';
import { decodeCursor, encodeCursor, cursorWhere } from '@/modules/forum/cursor';
import { relationId } from '@/modules/public-content/sanitize';

import { detailSchema, listSchema } from './schemas';
import { fanMediaUrl } from './token';

import type { FanUpload } from '@/payload-types';
import type { Payload, PayloadRequest, Where } from 'payload';

export async function getFanContext(headers: Headers) {
  if (!isEnabled('fanUploads')) throw new AuthError('forbidden', 404);
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers });
  const active = user && !user.bannedAt && !user.deletedAt && !user.anonymizedAt ? user : undefined;
  const req = await createLocalReq({ user: active, req: { headers } }, payload);
  return { payload, req };
}
export async function readFanUpload(payload: Payload, req: PayloadRequest, id: number) {
  const upload = await payload.findByID({
    collection: 'fanUploads',
    id,
    req,
    overrideAccess: false,
    depth: 0,
  });
  if (
    upload.status !== 'approved' &&
    !isStaff(req.user) &&
    relationId(upload.author) !== req.user?.id
  )
    throw new AuthError('forbidden', 404);
  return upload;
}
export function fanUploadDto(
  upload: FanUpload,
  nickname: string,
  viewerId?: number,
  visibleCities: string[] = [],
  liked = false,
  favorited = false,
  editor = false,
) {
  const owned = relationId(upload.author) === viewerId;
  const ready = upload.processingStatus === 'ready';
  const frame = demoFanFrame(upload, nickname);
  return {
    liked,
    favorited,
    id: upload.id,
    kind: upload.kind,
    source: upload.source,
    caption: frame?.caption ?? upload.caption ?? '',
    textBody: upload.textBody ?? '',
    externalUrl: upload.externalUrl ?? null,
    city:
      upload.cityOptIn && (owned || visibleCities.includes(upload.city ?? ''))
        ? (upload.city ?? null)
        : null,
    status: upload.status,
    rejectedReason: owned ? (upload.rejectedReason ?? null) : null,
    processingStatus: upload.processingStatus,
    likesCount: upload.likesCount ?? 0,
    viewsCount: upload.viewsCount ?? 0,
    author: { nickname },
    owned,
    createdAt: upload.createdAt,
    contest: relationId(upload.contest) ?? null,
    artistReplyUrl: upload.artistReply
      ? `/api/media/video/${relationId(upload.artistReply)}`
      : null,
    isFanVideoOfTheWeek: upload.isFanVideoOfTheWeek ?? false,
    editorPick: upload.status === 'approved' && Boolean(upload.editorPick),
    canChoose:
      editor &&
      upload.status === 'approved' &&
      !upload.isAdult &&
      Boolean(upload.rightsConfirmed) &&
      ready,
    blurhash: upload.blurhash ?? null,
    imageUrl: ready && upload.kind === 'image' ? fanMediaUrl(upload.id, '800') : null,
    posterAlt: frame?.alt,
    posterUrl:
      frame?.posterUrl ??
      (ready && upload.kind === 'video' && !upload.externalUrl
        ? fanMediaUrl(upload.id, 'poster')
        : null),
    videoUrl:
      ready && upload.kind === 'video' && !upload.externalUrl
        ? fanMediaUrl(upload.id, 'video')
        : null,
    originalUrl: owned && ready && upload.originalKey ? fanMediaUrl(upload.id, 'original') : null,
  };
}
async function actorState(payload: Payload, req: PayloadRequest, ids: number[]) {
  if (!req.user || !ids.length) return { likes: new Set<number>(), favorites: new Set<number>() };
  const where = {
    user: { equals: req.user.id },
    targetCollection: { equals: 'fanUploads' },
    targetId: { in: ids },
  };
  const [likes, favorites] = await Promise.all([
    payload.find({
      collection: 'reactions',
      req,
      overrideAccess: false,
      depth: 0,
      limit: ids.length,
      where: { ...where, type: { equals: 'heart' } },
      select: { targetId: true },
    }),
    payload.find({
      collection: 'favorites',
      req,
      overrideAccess: false,
      depth: 0,
      limit: ids.length,
      where,
      select: { targetId: true },
    }),
  ]);
  return {
    likes: new Set(likes.docs.map((row) => row.targetId)),
    favorites: new Set(favorites.docs.map((row) => row.targetId)),
  };
}
export async function runFanRead(action: string, input: unknown, headers: Headers) {
  const { payload, req } = await getFanContext(headers);
  const visibleCities: string[] = (await listFanCities('ru', headers)).map((city) => city.id);
  if (action === 'options') {
    const parsed = z
      .object({
        locale: z.enum(['ru', 'uk']).default('ru'),
        page: z.coerce.number().int().min(1).max(1000).default(1),
      })
      .safeParse(input);
    if (!parsed.success) throw new AuthError('validation', 400);
    const { locale, page } = parsed.data;
    const options = await Promise.all(
      (['events', 'tracks', 'contests'] as const).map(async (collection) => {
        const result = await payload.find({
          collection,
          req,
          overrideAccess: false,
          locale,
          depth: 0,
          page,
          limit: 30,
          sort: '-createdAt',
          where: {
            _status: { equals: 'published' },
            ...(collection === 'contests'
              ? {
                  status: { in: ['active', 'submissions'] },
                  startsAt: { less_than_equal: new Date().toISOString() },
                  endsAt: { greater_than: new Date().toISOString() },
                }
              : {}),
          },
          select: { title: true },
        });
        return {
          collection,
          items: result.docs.map((doc) => ({ id: doc.id, title: doc.title })),
          hasNext: result.hasNextPage,
        };
      }),
    );
    return {
      choices: {
        linkedEvent: options[0]?.items ?? [],
        linkedTrack: options[1]?.items ?? [],
        contest: options[2]?.items ?? [],
      },
      nextPage: options.some((result) => result.hasNext) ? page + 1 : null,
    };
  }
  if (action === 'detail') {
    const parsed = detailSchema.safeParse(input);
    if (!parsed.success) throw new AuthError('validation', 400);
    const upload = await readFanUpload(payload, req, parsed.data.id);
    const author = await payload.findByID({
      collection: 'users',
      id: relationId(upload.author) ?? 0,
      req,
      overrideAccess: true,
      depth: 0,
      select: { nickname: true },
    });
    const state = await actorState(payload, req, [upload.id]);
    return {
      item: fanUploadDto(
        upload,
        author.nickname,
        req.user?.id,
        visibleCities,
        state.likes.has(upload.id),
        state.favorites.has(upload.id),
        isEditor(req.user),
      ),
    };
  }
  const parsed = listSchema.safeParse(input);
  if (!parsed.success) throw new AuthError('validation', 400);
  const data = parsed.data;
  const mine = action === 'mine';
  if (mine && !req.user) throw new AuthError('credentials', 401);
  if (action !== 'list' && !mine) throw new AuthError('forbidden', 404);
  const scope = JSON.stringify({ action, ...data, cursor: undefined });
  const pinnedOrder = !mine && data.videos === 'true' && data.tab === 'new';
  const cursor = decodeCursor(data.cursor, scope, data.tab === 'popular' || pinnedOrder ? 2 : 1);
  if (pinnedOrder && cursor && typeof cursor[0] !== 'boolean')
    throw new AuthError('validation', 400);
  const and: Where[] = [
    mine ? { author: { equals: req.user?.id } } : { status: { equals: 'approved' } },
  ];
  if (!mine) and.push({ processingStatus: { equals: 'ready' } }, { isAdult: { not_equals: true } });
  if (data.videos === 'true') and.push({ kind: { equals: 'video' } });
  if (data.fanCam === 'true') and.push({ source: { equals: 'fanCam' } });
  if (data.contest) and.push({ contest: { equals: data.contest } });
  if (data.city && !visibleCities.includes(data.city))
    return { items: [], nextCursor: null, viewer: null };
  if (data.city) and.push({ city: { equals: data.city } }, { cityOptIn: { equals: true } });
  if (data.tag) and.push({ tags: { contains: data.tag } });
  if (data.tab === 'text') and.push({ kind: { equals: 'text' } });
  if (['art', 'concerts', 'edits'].includes(data.tab)) and.push({ tags: { contains: data.tab } });
  if (data.tab === 'popular')
    and.push({ approvedAt: { greater_than: new Date(Date.now() - 7 * 86400_000).toISOString() } });
  if (cursor)
    and.push(
      data.tab === 'popular'
        ? cursorWhere(
            [
              { field: 'likesCount', descending: true },
              { field: 'id', descending: true },
            ],
            cursor,
          )
        : pinnedOrder
          ? cursor[0] === true
            ? {
                or: [
                  { isFanVideoOfTheWeek: { not_equals: true } },
                  {
                    and: [
                      { isFanVideoOfTheWeek: { equals: true } },
                      { id: { less_than: cursor[1] } },
                    ],
                  },
                ],
              }
            : {
                and: [
                  { isFanVideoOfTheWeek: { not_equals: true } },
                  { id: { less_than: cursor[1] } },
                ],
              }
          : { id: { less_than: cursor[0] } },
    );
  const result = await payload.find({
    collection: 'fanUploads',
    req,
    overrideAccess: false,
    depth: 0,
    limit: 19,
    pagination: false,
    sort:
      data.tab === 'popular'
        ? ['-likesCount', '-id']
        : pinnedOrder
          ? ['-isFanVideoOfTheWeek', '-id']
          : '-id',
    where: { and },
  });
  const docs = result.docs.slice(0, 18);
  const state = await actorState(
    payload,
    req,
    docs.map((doc) => doc.id),
  );
  const ids = [...new Set(docs.map((upload) => relationId(upload.author) ?? 0))];
  const authors = ids.length
    ? await payload.find({
        collection: 'users',
        req,
        overrideAccess: true,
        depth: 0,
        limit: ids.length,
        where: { id: { in: ids } },
        select: { nickname: true },
      })
    : { docs: [] };
  const names = new Map(authors.docs.map((author) => [author.id, author.nickname]));
  const last = docs.at(-1);
  const counts = data.contest ? await contestVoteCounts(data.contest, headers) : null;
  return {
    items: docs.map((upload) => ({
      ...fanUploadDto(
        upload,
        names.get(relationId(upload.author) ?? 0) ?? '',
        req.user?.id,
        visibleCities,
        state.likes.has(upload.id),
        state.favorites.has(upload.id),
        isEditor(req.user),
      ),
      votesCount: counts ? (counts.find((count) => count.id === upload.id)?.votes ?? 0) : null,
    })),
    nextCursor:
      result.docs.length > 18 && last
        ? encodeCursor(
            scope,
            data.tab === 'popular'
              ? [last.likesCount ?? 0, last.id]
              : pinnedOrder
                ? [last.isFanVideoOfTheWeek ?? false, last.id]
                : [last.id],
          )
        : null,
    viewer: req.user
      ? { id: req.user.id, nickname: req.user.nickname, moderator: isStaff(req.user) }
      : null,
  };
}

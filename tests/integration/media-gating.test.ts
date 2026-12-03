import { createHash, randomUUID } from 'node:crypto';

import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { getEntitlementLevel } from '@/access';
import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getReadyRedis } from '@/lib/redis';
import { getContentViewer } from '@/modules/access/viewer';
import { deliverMedia } from '@/modules/media/delivery';
import { recordTrackListening } from '@/modules/media/play-count';

import {
  createProtectedMediaFixtures,
  removeProtectedMediaFixtures,
} from '../helpers/media-fixtures';

import type { ProtectedMediaFixtures } from '../helpers/media-fixtures';
import type { Payload } from 'payload';

let payload: Payload;
let fixture: ProtectedMediaFixtures;
let fanCookie: string;
let vipCookie: string;
let trackId: number;
let galleryId: number;
let imageId: number;
let audioId: number;
let subscriptionId: number;
let privateFilename: string;
const origin = new URL(env.NEXT_PUBLIC_SITE_URL).origin;
const headers = (cookie?: string) =>
  new Headers({ origin, ...(cookie ? { cookie: cookie.split(';')[0] ?? '' } : {}) });
beforeAll(async () => {
  payload = await getPayloadClient();
  fixture = await createProtectedMediaFixtures(payload);
  ({ fanCookie, vipCookie, trackId, galleryId, imageId, audioId, subscriptionId, privateFilename } =
    fixture);
}, 40_000);
afterAll(async () => {
  if (!payload) return;
  try {
    if (fixture) await removeProtectedMediaFixtures(payload, fixture.records);
  } finally {
    await payload.destroy();
  }
}, 40_000);

describe('real guest, fan and subscription VIP media delivery', () => {
  it('refuses private metadata and audio bytes to guests and ordinary fans', async () => {
    for (const cookie of [undefined, fanCookie]) {
      const viewer = await getContentViewer(headers(cookie));
      expect(await getEntitlementLevel(viewer.req)).toBe(0);
      await expect(
        payload.findByID({
          collection: 'privateMedia',
          id: audioId,
          user: viewer.user,
          req: viewer.req,
          overrideAccess: false,
        }),
      ).rejects.toMatchObject({ status: expect.any(Number) });
      const response = await deliverMedia(
        new Request(`${origin}/api/media/audio/${trackId}`, { headers: headers(cookie) }),
        'audio',
        String(trackId),
      );
      expect([403, 404]).toContain(response.status);
      expect(await response.text()).toBe('');
      expect(response.headers.get('location')).toBeNull();
    }
  });
  it('streams real private bytes and a byte Range only for the active subscription', async () => {
    const request = new Request(`${origin}/api/media/audio/${trackId}`, {
      headers: headers(vipCookie),
    });
    const viewer = await getContentViewer(request.headers);
    expect(viewer.level).toBe(2);
    const response = await deliverMedia(request, 'audio', String(trackId));
    expect(response.status).toBe(200);
    const bytes = Buffer.from(await response.arrayBuffer());
    expect(bytes.subarray(0, 4).toString()).toBe('RIFF');
    expect(JSON.stringify([...response.headers])).not.toContain(privateFilename);
    const rangeHeaders = headers(vipCookie);
    rangeHeaders.set('range', 'bytes=0-3');
    const partial = await deliverMedia(
      new Request(request, { headers: rangeHeaders }),
      'audio',
      String(trackId),
    );
    expect(partial.status).toBe(206);
    expect(partial.headers.get('content-range')).toMatch(/^bytes 0-3\//u);
    expect(Buffer.from(await partial.arrayBuffer()).toString()).toBe('RIFF');
  });
  it('gives locked viewers derived 24px previews while protecting the gallery original', async () => {
    const denied = await deliverMedia(
      new Request(`${origin}/api/media/gallery/${galleryId}`),
      'gallery',
      String(galleryId),
    );
    expect([403, 404]).toContain(denied.status);
    const response = await deliverMedia(
      new Request(`${origin}/api/media/gallery/${galleryId}/preview`),
      'gallery',
      String(galleryId),
      true,
    );
    expect(response.status).toBe(200);
    const bytes = Buffer.from(await response.arrayBuffer());
    const image = await sharp(bytes).metadata();
    expect(Math.max(image.width ?? 0, image.height ?? 0)).toBe(24);
    expect(bytes.toString()).not.toContain('protected-');
    const full = await deliverMedia(
      new Request(`${origin}/api/media/gallery/${galleryId}`, { headers: headers(vipCookie) }),
      'gallery',
      String(galleryId),
    );
    expect(full.status).toBe(200);
    expect((await sharp(Buffer.from(await full.arrayBuffer())).metadata()).height).toBe(600);
    expect(imageId).toBeGreaterThan(0);
  });
  it('requires 30 real server seconds and deduplicates replayed listening ticks', async () => {
    const sessionId = randomUUID();
    const call = (phase: 'start' | 'tick') =>
      recordTrackListening(
        new Request(`${origin}/api/music/${trackId}/play`, {
          method: 'POST',
          headers: headers(vipCookie),
          body: JSON.stringify({ phase, sessionId }),
        }),
        String(trackId),
      );
    expect((await call('start')).status).toBe(204);
    expect((await call('tick')).status).toBe(429);
    const listener = createHash('sha256').update(`user:${fixture.vipId}`).digest('hex');
    const redis = await getReadyRedis();
    const sessionKey = `listen:session:${listener}:${trackId}:${sessionId}`;
    await redis.set(sessionKey, String(Date.now() - 31_000), 'EX', 120);
    expect((await call('tick')).status).toBe(204);
    expect((await call('tick')).status).toBe(429);
    const track = await payload.findByID({
      collection: 'tracks',
      id: trackId,
      overrideAccess: true,
      depth: 0,
    });
    expect(track.playCount).toBe(1);
    await redis.del(sessionKey, `listen:window:${listener}:${trackId}`);
  });
  it('revokes an already issued session immediately after the subscription expires', async () => {
    await payload.update({
      collection: 'subscriptions',
      id: subscriptionId,
      overrideAccess: true,
      data: { status: 'expired', currentPeriodEnd: new Date(Date.now() - 1000).toISOString() },
    });
    const response = await deliverMedia(
      new Request(`${origin}/api/media/audio/${trackId}`, { headers: headers(vipCookie) }),
      'audio',
      String(trackId),
    );
    expect([403, 404]).toContain(response.status);
    expect((await getContentViewer(headers(vipCookie))).level).toBe(0);
  });
});

'use server';

import { headers } from 'next/headers';

import { requireRole } from '@/modules/auth/guards';
import { assertSameOrigin } from '@/modules/auth/http';
import { protectServerAction } from '@/modules/security/server-action';
import { textCheckCopy } from '@/modules/text-audit/admin-copy';

import { publishBilingualPost } from './publication';
import { reorderReels } from './reels';

export async function publishQuickPost(input: unknown) {
  try {
    const requestHeaders = new Headers(await headers());
    assertSameOrigin(requestHeaders);
    return await protectServerAction(requestHeaders, async () => {
      const { payload, user } = await requireRole(requestHeaders, ['admin', 'artist']);
      return publishBilingualPost(payload, user, input, requestHeaders);
    });
  } catch (error) {
    const blockedText =
      error instanceof Error &&
      Object.values(textCheckCopy).some(({ blocked }) => error.message.startsWith(blocked));
    return { ok: false as const, blockedText };
  }
}
export async function saveReelOrder(input: unknown) {
  try {
    const requestHeaders = new Headers(await headers());
    assertSameOrigin(requestHeaders);
    return await protectServerAction(requestHeaders, async () => {
      const { payload, user } = await requireRole(requestHeaders, ['admin', 'artist']);
      await reorderReels(payload, user, input, requestHeaders);
      return { ok: true as const };
    });
  } catch {
    return { ok: false as const };
  }
}

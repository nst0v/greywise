import 'server-only';

import { createLocalReq } from 'payload';

import { portal } from '@/config/portal';
import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { AuthError } from '@/modules/auth/errors';

import { copyrightInput } from './copyright-schema';

export async function submitCopyrightNotice(input: unknown, headers: Headers) {
  if (!portal.legal.copyrightSubmissions) throw new AuthError('forbidden', 404);
  const result = copyrightInput.safeParse(input);
  if (!result.success) throw new AuthError('validation', 400);
  const data = result.data;
  if (new URL(data.contentUrl).origin !== new URL(env.NEXT_PUBLIC_SITE_URL).origin)
    throw new AuthError('validation', 400);
  const payload = await getPayloadClient();
  const req = await createLocalReq(
    { req: { headers, context: { copyrightSubmission: true } } },
    payload,
  );
  let originalNotice: number | undefined;
  if (data.kind === 'counter') {
    const original = (
      await payload.find({
        collection: 'copyrightNotices',
        req,
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: {
          and: [{ reference: { equals: data.originalReference } }, { kind: { equals: 'notice' } }],
        },
        select: { reference: true },
      })
    ).docs[0];
    if (!original) throw new AuthError('validation', 400);
    originalNotice = original.id;
  }
  const reference = crypto.randomUUID();
  await payload.create({
    collection: 'copyrightNotices',
    req,
    overrideAccess: false,
    depth: 0,
    data: {
      reference,
      kind: data.kind,
      originalNotice,
      claimant: data.claimant,
      email: data.email,
      contentUrl: data.contentUrl,
      work: data.work,
      explanation: data.explanation,
      signature: data.signature,
      locale: data.locale,
      status: data.kind === 'counter' ? 'counterPending' : 'pending',
    },
  });
  return { ok: true, reference };
}

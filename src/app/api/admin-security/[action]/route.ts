import { getPayloadClient } from '@/lib/payload';
import { handleAdminSecurityPost } from '@/modules/admin-safety/http';
import { secondFactorDetails } from '@/modules/admin-safety/second-factor';
import { AuthError } from '@/modules/auth/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request, context: { params: Promise<{ action: string }> }) {
  return handleAdminSecurityPost(request, (await context.params).action);
}

export async function GET(request: Request, context: { params: Promise<{ action: string }> }) {
  if ((await context.params).action !== 'challenge')
    return Response.json({ ok: false }, { status: 404 });
  try {
    return Response.json(await secondFactorDetails(await getPayloadClient(), request.headers), {
      headers: { 'cache-control': 'no-store' },
    });
  } catch (error) {
    const known = error instanceof AuthError ? error : new AuthError('unavailable', 503);
    return Response.json(
      { ok: false, error: known.code },
      { status: known.status, headers: { 'cache-control': 'no-store' } },
    );
  }
}

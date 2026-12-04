import { resolveShortLink } from '@/modules/analytics/short-links';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return resolveShortLink(request, (await params).slug);
}

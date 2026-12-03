import { handleContentPost } from '@/modules/content-actions/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  return handleContentPost(request, (await params).action);
}

import { recordTrackListening } from '@/modules/media/play-count';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return recordTrackListening(request, (await params).id);
}

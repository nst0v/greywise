import { handleFanMapRead, handleFanMapWrite } from '@/modules/fan-map/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleFanMapRead(request);
}

export async function POST(request: Request) {
  return handleFanMapWrite(request);
}

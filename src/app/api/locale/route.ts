import { handleLocaleRequest } from '@/modules/identity/locale-request';

export async function POST(request: Request) {
  return handleLocaleRequest(request);
}

import { finishVkLogin, vkFailure } from '@/modules/auth/vk';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  try {
    return await finishVkLogin(request);
  } catch (error) {
    return vkFailure(error, request);
  }
}

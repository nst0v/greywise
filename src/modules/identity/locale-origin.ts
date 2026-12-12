import { samePreviewOrigin } from '@/modules/security/preview-origin';

export function validLocaleOrigin(headers: Headers, siteUrl: string) {
  const origin = headers.get('origin');
  if (!origin) return false;
  const site = new URL(siteUrl);
  if (origin === site.origin) return true;
  try {
    const source = new URL(origin);
    return source.origin === origin && samePreviewOrigin(source, headers.get('host'), site);
  } catch {
    return false;
  }
}

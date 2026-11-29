import { isLocale } from '@/i18n/config';
import { localizedRobots } from '@/modules/seo/robots';

export function GET(_request: Request, { params }: { params: Promise<{ locale: string }> }) {
  return params.then(({ locale }) => {
    if (!isLocale(locale)) return new Response(null, { status: 404 });
    return new Response(localizedRobots(locale), {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Language': locale },
    });
  });
}

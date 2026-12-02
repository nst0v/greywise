import StyleguidePage from '@/app/[locale]/(site)/styleguide/page';
import { defaultLocale } from '@/i18n/config';

export const metadata = { robots: { index: false, follow: false } };

export default function DeveloperStyleguide() {
  return <StyleguidePage params={Promise.resolve({ locale: defaultLocale })} />;
}

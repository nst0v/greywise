import { notFound } from 'next/navigation';

import { isLocale } from '@/i18n/config';
import { settingsCopy } from '@/modules/settings/copy';
import { getSiteSettings } from '@/modules/settings/service';

export const metadata = { robots: { index: false, follow: false } };
export default async function MaintenancePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = settingsCopy(locale);
  const settings = await getSiteSettings(locale);
  return (
    <main className="section-shell surface-olive" id="main-content">
      <div className="section-shell__inner">
        <p className="wordmark">{copy.brand}</p>
        <h1>{copy.pause}</h1>
        <p className="intro">{settings.maintenanceMessage || copy.message}</p>
        <a className="pill-button" href={`/${locale}`}>
          {copy.retry}
        </a>
      </div>
    </main>
  );
}

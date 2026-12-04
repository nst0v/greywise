import { portalFonts } from '@/config/fonts';
import { getCommonMessages } from '@/i18n/common';
import { defaultLocale } from '@/i18n/config';
import { getPathname } from '@/i18n/navigation';

import '@/styles/globals.css';

export default function GlobalNotFound() {
  const messages = getCommonMessages(defaultLocale);
  return (
    <html className={portalFonts} lang={defaultLocale}>
      <body>
        <main className="fallback-shell" id="main-content">
          <h1>{messages.notFound.title}</h1>
          <p>{messages.notFound.description}</p>
          <a className="button" href={getPathname({ locale: defaultLocale, href: '/' })}>
            {messages.site.home}
          </a>
        </main>
      </body>
    </html>
  );
}

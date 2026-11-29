import { defaultLocale } from '@/i18n/config';
import { getPathname } from '@/i18n/navigation';

import ru from '../../messages/ru/common.json';
import '@/styles/globals.css';

export default function GlobalNotFound() {
  return (
    <html lang="ru">
      <body>
        <main className="fallback-shell" id="main-content">
          <h1>{ru.notFound.title}</h1>
          <p>{ru.notFound.description}</p>
          <a className="button" href={getPathname({ locale: defaultLocale, href: '/' })}>
            {ru.site.home}
          </a>
        </main>
      </body>
    </html>
  );
}

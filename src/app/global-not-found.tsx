import Link from 'next/link';

import ru from '@/messages/ru.json';
import '@/styles/globals.css';

export default function GlobalNotFound() {
  return (
    <html lang="ru">
      <body>
        <main className="fallback-shell" id="main-content">
          <h1>{ru.notFound.title}</h1>
          <p>{ru.notFound.description}</p>
          <Link className="button" href="/ru">
            {ru.site.home}
          </Link>
        </main>
      </body>
    </html>
  );
}

'use client';

import Link from 'next/link';
import { useState } from 'react';

import { saveReelOrder } from '@/modules/admin-center/actions';
import { adminCenterCopy } from '@/modules/admin-center/copy';
import { moveReel } from '@/modules/admin-center/schema';

import type { Locale } from '@/i18n/config';

export type ReelRow = { id: number; title: string; views: number; likes: number };
export function ReelsManager({
  initial,
  locale,
  page,
  hasNext,
}: {
  initial: ReelRow[];
  locale: Locale;
  page: number;
  hasNext: boolean;
}) {
  const copy = adminCenterCopy[locale];
  const [items, setItems] = useState(initial);
  const [drag, setDrag] = useState<number>();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  return (
    <section className="greywiese-admin-form">
      <h1>{copy.reels}</h1>
      {!items.length ? (
        <p>{copy.empty}</p>
      ) : (
        <ol className="greywiese-reels-order">
          {items.map((reel, index) => (
            <li key={reel.id}>
              <button
                type="button"
                className="greywiese-admin-button"
                aria-label={`${copy.reels}: ${reel.title}`}
                draggable
                onDragStart={() => setDrag(index)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  if (drag !== undefined) setItems(moveReel(items, drag, index));
                  setDrag(undefined);
                }}
              >
                {copy.reels}
              </button>
              <Link href={`/admin/collections/reels/${reel.id}?locale=${locale}`}>
                {reel.title}
              </Link>
              <span>
                {copy.views}: {new Intl.NumberFormat(locale).format(reel.views)} · {copy.likes}:{' '}
                {new Intl.NumberFormat(locale).format(reel.likes)}
              </span>
              <div>
                <button
                  className="greywiese-admin-button"
                  type="button"
                  aria-label={`${copy.moveUp}: ${reel.title}`}
                  disabled={index === 0 || pending}
                  onClick={() => setItems(moveReel(items, index, index - 1))}
                >
                  {copy.moveUp}
                </button>
                <button
                  className="greywiese-admin-button"
                  type="button"
                  aria-label={`${copy.moveDown}: ${reel.title}`}
                  disabled={index === items.length - 1 || pending}
                  onClick={() => setItems(moveReel(items, index, index + 1))}
                >
                  {copy.moveDown}
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
      <button
        className="greywiese-admin-button"
        disabled={pending || !items.length}
        type="button"
        onClick={async () => {
          setPending(true);
          try {
            const result = await saveReelOrder({ ids: items.map((item) => item.id) });
            setMessage(result.ok ? copy.saved : copy.error);
          } catch {
            setMessage(copy.error);
          } finally {
            setPending(false);
          }
        }}
      >
        {pending ? copy.saving : copy.saveOrder}
      </button>
      <p role="status">{message}</p>
      <nav className="greywiese-admin-languages">
        {page > 1 ? (
          <Link href={`/admin/center/reels?page=${page - 1}`}>{copy.previous}</Link>
        ) : null}
        {hasNext ? <Link href={`/admin/center/reels?page=${page + 1}`}>{copy.more}</Link> : null}
      </nav>
    </section>
  );
}

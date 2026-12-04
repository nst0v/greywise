'use client';

import { useState } from 'react';

import { adminCenterCopy } from '@/modules/admin-center/copy';

import type { Locale } from '@/i18n/config';

export function PinThread({
  id,
  initial,
  locale,
}: {
  id: number;
  initial: boolean;
  locale: Locale;
}) {
  const copy = adminCenterCopy[locale];
  const [active, setActive] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  return (
    <span>
      <button
        className="greywiese-admin-button"
        type="button"
        aria-pressed={active}
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError(false);
          try {
            const response = await fetch('/api/forum/moderate', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ thread: id, action: 'pin', active: !active, locale }),
              signal: AbortSignal.timeout(15000),
            });
            if (!response.ok) throw new Error('pin');
            setActive(!active);
          } catch {
            setError(true);
          } finally {
            setPending(false);
          }
        }}
      >
        {active ? copy.unpin : copy.pin}
      </button>
      {error ? <span role="status">{copy.error}</span> : null}
    </span>
  );
}

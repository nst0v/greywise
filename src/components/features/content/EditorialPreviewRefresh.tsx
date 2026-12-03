'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export function EditorialPreviewRefresh() {
  const router = useRouter();
  useEffect(() => {
    const origin = window.location.origin;
    const receive = (event: MessageEvent<unknown>) => {
      if (
        event.origin !== origin ||
        (event.source !== window.parent && event.source !== window.opener) ||
        !event.data ||
        typeof event.data !== 'object'
      )
        return;
      if ('type' in event.data && event.data.type === 'payload-document-event') router.refresh();
    };
    window.addEventListener('message', receive);
    const ready = { type: 'payload-live-preview', ready: true };
    if (window.parent !== window) window.parent.postMessage(ready, origin);
    if (window.opener) window.opener.postMessage(ready, origin);
    return () => window.removeEventListener('message', receive);
  }, [router]);
  return null;
}

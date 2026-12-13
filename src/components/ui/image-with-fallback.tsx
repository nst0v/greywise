'use client';

import Image from 'next/image';
import { useState } from 'react';

import type { ImageProps } from 'next/image';
import type { ReactNode } from 'react';

// Already painted and priority images stay visible through hydration.
function markPending(image: HTMLImageElement | null) {
  if (image && !image.complete) image.dataset.pending = '';
}

export function ImageWithFallback({
  alt,
  fallback,
  ...props
}: Omit<ImageProps, 'onError'> & { fallback: ReactNode }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    fallback
  ) : (
    <Image
      {...props}
      alt={alt}
      ref={props.priority || props.placeholder === 'blur' ? undefined : markPending}
      onLoad={(event) => {
        delete event.currentTarget.dataset.pending;
        props.onLoad?.(event);
      }}
      onError={() => setFailed(true)}
    />
  );
}

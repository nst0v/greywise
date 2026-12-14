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
  fallbackSrc,
  ...props
}: Omit<ImageProps, 'onError'> & { fallback: ReactNode; fallbackSrc?: string }) {
  const [state, setState] = useState<'primary' | 'backup' | 'failed'>('primary');
  const fail = () => setState(state === 'primary' && fallbackSrc ? 'backup' : 'failed');
  return state === 'failed' ? (
    fallback
  ) : (
    <Image
      key={state}
      {...props}
      src={state === 'backup' && fallbackSrc ? fallbackSrc : props.src}
      alt={alt}
      ref={props.priority || props.placeholder === 'blur' ? undefined : markPending}
      onLoad={(event) => {
        delete event.currentTarget.dataset.pending;
        props.onLoad?.(event);
      }}
      onError={fail}
    />
  );
}

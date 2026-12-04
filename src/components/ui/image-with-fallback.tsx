'use client';

import Image from 'next/image';
import { useState } from 'react';

import type { ImageProps } from 'next/image';
import type { ReactNode } from 'react';

export function ImageWithFallback({
  alt,
  fallback,
  ...props
}: Omit<ImageProps, 'onError'> & { fallback: ReactNode }) {
  const [failed, setFailed] = useState(false);
  return failed ? fallback : <Image {...props} alt={alt} onError={() => setFailed(true)} />;
}

import { resolveSkeleton, type SkeletonParams } from '@/modules/skeleton/service';

import type { ReactNode } from 'react';

export default async function SkeletonLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<SkeletonParams>;
}) {
  // Validate before the loading boundary can start a streamed 200 response.
  resolveSkeleton(await params);
  return children;
}

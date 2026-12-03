import { notFound } from 'next/navigation';

import { isEnabled } from '@/config/features';

import type { ReactNode } from 'react';

export default function Layout({ children }: { children: ReactNode }) {
  if (!isEnabled('forum')) notFound();
  return children;
}

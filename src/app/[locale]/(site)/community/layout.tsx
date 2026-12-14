import { notFound } from 'next/navigation';

import { ForumShell } from '@/components/features/forum/page';
import { DocumentBoundary } from '@/components/ui/document-boundary';
import { isEnabled } from '@/config/features';

import type { ReactNode } from 'react';

export default function Layout({ children }: { children: ReactNode }) {
  if (!isEnabled('forum')) notFound();
  return (
    <DocumentBoundary>
      <ForumShell>{children}</ForumShell>
    </DocumentBoundary>
  );
}

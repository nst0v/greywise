import { SiteHeader } from '@/components/ui/site-header';

import type { ReactNode } from 'react';

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site-shell">
      <SiteHeader />
      {children}
    </div>
  );
}

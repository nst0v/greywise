import { getTranslations } from 'next-intl/server';

export default async function Loading() {
  const t = await getTranslations('loading');

  return (
    <main aria-busy="true" className="home-content" id="main-content">
      <span className="sr-only" role="status">
        {t('label')}
      </span>
      <div aria-hidden="true" className="skeleton skeleton-eyebrow" />
      <div aria-hidden="true" className="skeleton skeleton-title" />
      <div aria-hidden="true" className="skeleton skeleton-text" />
    </main>
  );
}

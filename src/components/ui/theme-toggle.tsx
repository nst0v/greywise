'use client';

import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';

export function ThemeToggle() {
  const t = useTranslations('site');
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <button
      className="text-button"
      onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
      type="button"
    >
      {t('changeTheme')}
    </button>
  );
}

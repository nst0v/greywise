'use client';

import { Moon, Sun } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';

import { currentTheme, toggleTheme, watchTheme, type Theme } from '@/modules/presentation/theme';

import styles from './theme-toggle.module.css';

const fallback = (): Theme => 'light';

export function ThemeToggle() {
  const t = useTranslations('site');
  const dark = useSyncExternalStore(watchTheme, currentTheme, fallback) === 'dark';
  const label = dark ? t('switchToLight') : t('switchToDark');
  const Icon = dark ? Sun : Moon;
  return (
    <button
      className={styles.toggle}
      type="button"
      aria-label={label}
      title={label}
      onClick={toggleTheme}
    >
      <Icon aria-hidden size={20} strokeWidth={1.6} />
    </button>
  );
}

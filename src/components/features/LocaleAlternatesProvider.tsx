'use client';

import { createContext, useContext, type ReactNode } from 'react';

import type { Locale } from '@/i18n/config';

export type LocaleAlternates = Partial<Record<Locale, string>>;
const AlternatesContext = createContext<LocaleAlternates>({});

/** A server layout or page supplies sibling paths resolved from the same document. */
export function LocaleAlternatesProvider({
  alternates,
  children,
}: {
  alternates: LocaleAlternates;
  children: ReactNode;
}) {
  return <AlternatesContext.Provider value={alternates}>{children}</AlternatesContext.Provider>;
}

export function LocaleAlternatesRoot({
  alternates = {},
  children,
}: {
  alternates?: LocaleAlternates;
  children: ReactNode;
}) {
  return <LocaleAlternatesProvider alternates={alternates}>{children}</LocaleAlternatesProvider>;
}

export function useLocaleAlternates() {
  return useContext(AlternatesContext);
}

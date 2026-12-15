'use client';

import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';

import type { Locale } from '@/i18n/config';

export type LocaleAlternates = Partial<Record<Locale, string>>;
const AlternatesContext = createContext<LocaleAlternates>({});
const RegisterAlternates = createContext<((paths?: LocaleAlternates) => void) | null>(null);

/** Publish the active document's translations to the header and footer outside the page. */
export function LocaleAlternatesProvider({
  alternates,
  children,
}: {
  alternates: LocaleAlternates;
  children: ReactNode;
}) {
  const register = useContext(RegisterAlternates);
  useLayoutEffect(() => {
    if (!register) return;
    register(alternates);
    return () => register();
  }, [alternates, register]);
  return <AlternatesContext.Provider value={alternates}>{children}</AlternatesContext.Provider>;
}

export function LocaleAlternatesRoot({
  alternates = {},
  children,
}: {
  alternates?: LocaleAlternates;
  children: ReactNode;
}) {
  const [active, setActive] = useState<LocaleAlternates>();
  return (
    <RegisterAlternates.Provider value={setActive}>
      <AlternatesContext.Provider value={active ?? alternates}>
        {children}
      </AlternatesContext.Provider>
    </RegisterAlternates.Provider>
  );
}

export function useLocaleAlternates() {
  return useContext(AlternatesContext);
}

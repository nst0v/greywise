import { Check, MapPin, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import { searchPlaces, type Place } from '@/modules/fan-map/places';

import styles from './map.module.css';

import type { Locale } from '@/i18n/config';

export function CitySearch({
  locale,
  onSelect,
  onType,
  selected,
}: {
  locale: Locale;
  selected?: string;
  onType: () => void;
  onSelect: (place: Place) => void;
}) {
  const t = useTranslations('badges.atlas');
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const items = searchPlaces(query, locale);
  function select(city: Place) {
    setOpen(false);
    setQuery('');
    input.current?.blur();
    onSelect(city);
  }
  return (
    <div
      role="search"
      className={styles.search}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      {selected ? <MapPin size={18} aria-hidden /> : <Search size={18} aria-hidden />}
      {selected && !open && (
        <span data-selected-place="" role="status" className={styles.selected}>
          {selected}
          <Check size={18} aria-hidden />
        </span>
      )}
      <input
        ref={input}
        type="search"
        maxLength={70}
        enterKeyHint="search"
        placeholder={selected && !open ? undefined : t('search')}
        autoComplete="off"
        aria-label={t('search')}
        value={query}
        onChange={(e) => {
          onType();
          setQuery(e.currentTarget.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && open && query) {
            e.preventDefault();
            e.stopPropagation();
            setQuery('');
          }
          if (e.key === 'ArrowDown' && items.length) {
            e.preventDefault();
            e.currentTarget.parentElement?.querySelector('button')?.focus();
          }
          if (e.key === 'Enter' && items[0]) {
            e.preventDefault();
            select(items[0]);
          }
        }}
      />
      {open && query.trim() && (
        <div className={styles.results}>
          {items.length ? (
            items.map((city) => (
              <button
                type="button"
                key={city.lat + ',' + city.lng}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => select(city)}
                onKeyDown={(e) => {
                  const next =
                    e.key === 'ArrowDown'
                      ? e.currentTarget.nextElementSibling
                      : e.key === 'ArrowUp'
                        ? (e.currentTarget.previousElementSibling ??
                          e.currentTarget.parentElement?.previousElementSibling)
                        : null;
                  if (next instanceof HTMLElement) {
                    e.preventDefault();
                    next.focus();
                  }
                }}
              >
                <MapPin size={16} aria-hidden />
                {city.name}
              </button>
            ))
          ) : (
            <p role="status">{t('noMatch')}</p>
          )}
        </div>
      )}
    </div>
  );
}

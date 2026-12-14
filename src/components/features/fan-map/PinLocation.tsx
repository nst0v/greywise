import { ChevronDown, Map as MapIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { project, zoomAt, type View } from '@/modules/fan-map/atlas';
import { cityLabel, mapLabels } from '@/modules/fan-map/places';
import { roundPin, type ColoredPin, type Pin } from '@/modules/fan-map/schema';

import { Atlas } from './Atlas';
import { CitySearch } from './CitySearch';
import styles from './map.module.css';

import type { Locale } from '@/i18n/config';

export function PinLocation({
  pin,
  locale,
  initial,
  onChange,
}: {
  pin: ColoredPin | null;
  locale: Locale;
  initial?: View;
  onChange: (value: Pin | null) => void;
}) {
  const t = useTranslations('badges.atlas');
  const [expanded, setExpanded] = useState(false);
  const [name, setName] = useState<string>();
  const [version, setVersion] = useState(0);
  return (
    <div className={styles.location}>
      <CitySearch
        key={version}
        locale={locale}
        selected={pin ? (name ?? cityLabel(pin, locale) ?? t('marked')) : undefined}
        onType={() => {
          if (pin) onChange(null);
          setName(undefined);
        }}
        onSelect={(city) => {
          setExpanded(false);
          setName(city.name);
          onChange(roundPin(city));
        }}
      />
      <button
        type="button"
        className={styles.choose}
        aria-expanded={expanded}
        data-choose-map=""
        onClick={() => {
          setExpanded(!expanded);
          setVersion((v) => v + 1);
        }}
      >
        <MapIcon size={17} aria-hidden />
        {expanded ? t('hideMap') : t('chooseMap')}
        <ChevronDown size={16} aria-hidden />
      </button>
      {expanded && (
        <>
          <p>{t('searchHint')}</p>
          <Atlas
            locale={locale}
            labels={(view, size, bounds) =>
              mapLabels(view, size, locale, { pin, bounds }).map((label) => (
                <span
                  key={label.x + ',' + label.y}
                  className={styles.cityName}
                  style={{ left: label.x * 100 + '%', top: label.y * 100 + '%' }}
                >
                  {label.name}
                </span>
              ))
            }
            pin={pin}
            initial={pin ? zoomAt(project(pin), 48) : initial}
            choose={(selection) => {
              onChange(selection);
              setName(undefined);
              setVersion((v) => v + 1);
            }}
          />
        </>
      )}
    </div>
  );
}

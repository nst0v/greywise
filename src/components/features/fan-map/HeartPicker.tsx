import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { pinColors, type PinColor } from '@/modules/fan-map/schema';

import { heartPath, pinPaint } from './MapPins';
import styles from './pins.module.css';

export function HeartPicker({
  value,
  onChange,
}: {
  value: PinColor;
  onChange: (choice: PinColor) => void;
}) {
  const t = useTranslations('badges.atlas');
  const names: Record<PinColor, string> = {
    red: t('colors.red'),
    pink: t('colors.pink'),
    gold: t('colors.gold'),
    teal: t('colors.teal'),
    blue: t('colors.blue'),
    violet: t('colors.violet'),
  };
  const id = useId();
  return (
    <fieldset className={styles.palette}>
      <legend>
        {t('palette')} <span>{names[value]}</span>
      </legend>
      <div>
        {pinColors.map((color) => (
          <label key={color} title={names[color]}>
            <input
              type="radio"
              name="pin-color"
              value={color}
              aria-label={names[color]}
              checked={value === color}
              onChange={() => onChange(color)}
            />
            <svg aria-hidden viewBox="0 0 48 43" style={{ color: pinPaint(color) }}>
              <linearGradient id={id + color} x2="0.22" y2="1">
                <stop offset="0" stopColor="var(--color-white)" stopOpacity="0.32" />
                <stop offset="0.5" stopColor="var(--color-white)" stopOpacity="0" />
                <stop offset="1" stopColor="var(--color-ink)" stopOpacity="0.26" />
              </linearGradient>
              <path d={heartPath} fill="currentColor" />
              <path d={heartPath} fill={'url(#' + id + color + ')'} />
              <path
                className={styles.glint}
                d="M10 15C10.8 10.4 14.3 8.7 17.4 9.6"
                strokeWidth="2.4"
              />
            </svg>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

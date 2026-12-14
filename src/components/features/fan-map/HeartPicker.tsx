import { useTranslations } from 'next-intl';

import { pinColors, type PinColor } from '@/modules/fan-map/schema';

import { Heart } from './Heart';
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
            <Heart color={color} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

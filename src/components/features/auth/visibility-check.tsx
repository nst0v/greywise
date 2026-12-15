import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';

import styles from './visibility-check.module.css';

import type { AccountProps } from './account-settings';

export type Visibility = AccountProps['settings']['user']['visibility'];
export type ChangeVisibility = (field: keyof Visibility, checked: boolean) => void;

export function VisibilityCheck({
  name,
  field,
  enabled,
  visibility,
  onChange,
}: {
  name: keyof Visibility;
  field: string;
  enabled: boolean;
  visibility: Visibility;
  onChange: ChangeVisibility;
}) {
  const t = useTranslations('auth');
  return (
    <label className={styles.choice}>
      <input
        type="checkbox"
        name={name}
        checked={enabled && visibility[name]}
        disabled={!enabled}
        onChange={(event) => onChange(name, event.target.checked)}
      />
      <Check aria-hidden size={15} strokeWidth={3} />
      <span>
        {name === 'showBirthDate' ? t('showBirthday') : t('showOnProfile')}
        <span className="sr-only">{' ' + field}</span>
      </span>
    </label>
  );
}

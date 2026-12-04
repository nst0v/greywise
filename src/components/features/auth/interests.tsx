'use client';

import { useTranslations } from 'next-intl';

import { Checkbox } from '@/components/ui/checkbox';

import styles from './auth.module.css';

export function Interests({
  value,
  onChange,
}: {
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const t = useTranslations('auth');
  const choices = [
    ['music', t('interestMusic')],
    ['concerts', t('interestConcerts')],
    ['merch', t('interestMerch')],
    ['blog', t('interestBlog')],
    ['courses', t('interestCourses')],
    ['fanArt', t('interestFanArt')],
    ['discussions', t('interestDiscussions')],
  ] as const;
  return (
    <fieldset className={styles.choices}>
      <legend>{t('interestsTitle')}</legend>
      {choices.map(([id, label]) => (
        <Checkbox
          key={id}
          label={label}
          checked={value.includes(id)}
          onCheckedChange={(checked) =>
            onChange(checked === true ? [...value, id] : value.filter((item) => item !== id))
          }
        />
      ))}
    </fieldset>
  );
}
